/**
 * Painel lateral do escritório: a grade de abas e o conteúdo da aba ativa.
 * Cada aba é um arquivo de outro dono, carregado sob demanda e isolado por uma barreira de erro:
 * uma aba quebrada mostra a falha dentro dela e o resto do painel segue funcionando.
 * No desktop fica à direita (420px, recolhível). No celular vira folha inferior com três alturas.
 */
import { Component, lazy, Suspense, useRef, useState, type ComponentType, type LazyExoticComponent, type PointerEvent as PonteiroReact, type ReactNode } from 'react';
import { api } from '../api';
import { ABAS_LOCAIS, SO_LEITURA } from '../casa';
import type { Ator, Permissao, Reuniao } from '../contrato';
import { acoes, useEstado, useUi, type Aba } from '../loja';
import { Botao, Carregando, Falha, Kicker } from '../ui/kit';

interface DefAba {
  id: Aba; rotulo: string;
  /** 'dono' = só o dono; uma permissão = dono ou pessoa que a tenha; null = todos que entram. */
  exige: 'dono' | Permissao | null;
  Tela: LazyExoticComponent<ComponentType>;
}

const ABAS: DefAba[] = [
  { id: 'setores', rotulo: 'Setores', exige: null, Tela: lazy(() => import('./abas/Setores')) },
  { id: 'demandas', rotulo: 'Demandas', exige: 'instruir', Tela: lazy(() => import('./abas/Demandas')) },
  { id: 'automacoes', rotulo: 'Automações', exige: 'instruir', Tela: lazy(() => import('./abas/Automacoes')) },
  { id: 'reunioes', rotulo: 'Reuniões', exige: 'reunioes', Tela: lazy(() => import('./abas/Reunioes')) },
  { id: 'memoria', rotulo: 'Memória', exige: 'instruir', Tela: lazy(() => import('./abas/Memoria')) },
  { id: 'registro', rotulo: 'Registro', exige: null, Tela: lazy(() => import('./abas/Registro')) },
];

function alcanca(ator: Ator | null, exige: DefAba['exige']): boolean {
  if (!ator) return false;
  if (ator.tipo === 'dono' || exige === null) return true;
  if (exige === 'dono') return false;
  return ator.permissoes.includes(exige);
}

/* ───────── barreira de erro por aba ───────── */

class Barreira extends Component<{ nome: string; children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <Falha
        mensagem={`A aba ${this.props.nome} encontrou um erro e foi isolada. O resto do escritório segue funcionando. (${this.state.erro.message})`}
        aoTentar={() => this.setState({ erro: null })}
      />
    );
  }
}

/* ───────── cartão fixo da reunião ───────── */

function CartaoReuniao({ reuniao, podeEncerrar }: { reuniao: Reuniao; podeEncerrar: boolean }) {
  const [encerrando, setEncerrando] = useState(false);
  const onde = reuniao.tipo === 'sala-dono' ? 'Sala do Dono' : 'Auditório';
  const n = reuniao.participantes.length;

  async function encerrar() {
    setEncerrando(true);
    try {
      await api.reunioes.encerrar(reuniao.id);
      acoes.avisar('Reunião encerrada. A ata vira demandas e memória.');
      await acoes.recarregar();
    } catch (e) {
      acoes.avisar(e instanceof Error ? e.message : 'Não foi possível encerrar a reunião.', 'erro');
    } finally {
      setEncerrando(false);
    }
  }

  return (
    <section className="evc-reuniao">
      <Kicker className="piscando">{reuniao.status === 'encerrando' ? 'Reunião encerrando' : 'Reunião em andamento'}</Kicker>
      <h3>{reuniao.pauta || 'Sem pauta'}</h3>
      <p className="meta">{onde} · {n} {n === 1 ? 'participante' : 'participantes'}</p>
      <div className="botoes">
        <Botao pequeno variante="primario" onClick={() => acoes.abrirConversa(reuniao.tipo === 'sala-dono' ? 'sala-dono' : 'auditorio')}>
          {reuniao.tipo === 'sala-dono' ? 'Abrir chat da sala' : 'Abrir chat do auditório'}
        </Botao>
        {podeEncerrar ? (
          <Botao pequeno variante="perigo" carregando={encerrando} disabled={reuniao.status === 'encerrando'} onClick={encerrar}>Encerrar agora</Botao>
        ) : null}
      </div>
    </section>
  );
}

/* ───────── painel ───────── */

type Folha = 'meia' | 'cheia';

export default function Painel() {
  const estado = useEstado();
  const ui = useUi();
  const [folha, setFolha] = useState<Folha>('meia');
  const [arrasto, setArrasto] = useState<number | null>(null); // altura em px enquanto o dedo arrasta
  const inicio = useRef<{ y: number; altura: number; moveu: boolean } | null>(null);
  const caixa = useRef<HTMLElement | null>(null);

  const ator = estado?.ator ?? null;
  // nesta casa ficam só as abas que funcionam com dado local (Setores, Memória e Registro): ver ../casa.ts
  const visiveis = ABAS.filter((a) => alcanca(ator, a.exige) && (!SO_LEITURA || ABAS_LOCAIS.includes(a.id)));
  // a aba salva pode não estar ao alcance desta pessoa: cai na primeira que ela pode ver
  const ativa = visiveis.find((a) => a.id === ui.aba) ?? visiveis[0] ?? null;
  const reuniao = estado?.reuniao && estado.reuniao.status !== 'concluida' ? estado.reuniao : null;
  const contagem: Partial<Record<Aba, number>> = estado
    ? { demandas: estado.contadores.demandas_abertas, memoria: estado.contadores.melhorias }
    : {};

  /* alça da folha inferior (só aparece no celular) */
  function pegar(ev: PonteiroReact<HTMLButtonElement>) {
    const altura = caixa.current?.getBoundingClientRect().height ?? 0;
    inicio.current = { y: ev.clientY, altura, moveu: false };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  }
  function mover(ev: PonteiroReact<HTMLButtonElement>) {
    const i = inicio.current;
    if (!i) return;
    const dy = i.y - ev.clientY;
    if (Math.abs(dy) > 6) i.moveu = true;
    if (i.moveu) setArrasto(Math.max(56, Math.min(window.innerHeight - 56, i.altura + dy)));
  }
  function soltar() {
    const i = inicio.current;
    inicio.current = null;
    if (!i) return;
    if (!i.moveu) {
      // toque simples na alça: sobe um degrau, e do topo volta a recolher
      if (!ui.painelAberto) { setFolha('meia'); acoes.alternarPainel(true); }
      else if (folha === 'meia') setFolha('cheia');
      else acoes.alternarPainel(false);
    } else if (arrasto !== null) {
      const fracao = arrasto / window.innerHeight;
      if (fracao < 0.25) acoes.alternarPainel(false);
      else { setFolha(fracao < 0.68 ? 'meia' : 'cheia'); acoes.alternarPainel(true); }
    }
    setArrasto(null);
  }

  const altura = ui.painelAberto ? folha : 'recolhida';

  return (
    <>
      {!ui.painelAberto ? (
        <button type="button" className="evc-painel-abrir" onClick={() => acoes.alternarPainel(true)}>Abrir painel</button>
      ) : null}
      <aside
        ref={caixa}
        className="evc-painel"
        data-aberto={ui.painelAberto}
        data-folha={altura}
        data-arrastando={arrasto !== null}
        style={arrasto !== null ? { height: arrasto } : undefined}
        aria-label="Painel do escritório"
      >
        <button type="button" className="evc-alca" aria-label="Arraste para ajustar a altura do painel"
          onPointerDown={pegar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
          <span aria-hidden="true" />
          <em>{ativa ? ativa.rotulo : 'Painel'}</em>
        </button>

        <div className="evc-painel-topo">
          <div className="evc-abas" role="tablist" aria-label="Abas do painel">
            {visiveis.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={ativa?.id === a.id} className="evc-aba" onClick={() => acoes.abrirAba(a.id)}>
                <span>{a.rotulo}</span>
                {contagem[a.id] ? <b>{contagem[a.id]! > 99 ? '99+' : contagem[a.id]}</b> : null}
              </button>
            ))}
          </div>
          <button type="button" className="evc-recolher" onClick={() => acoes.alternarPainel(false)} title="Recolher o painel">Recolher</button>
        </div>

        {reuniao ? <CartaoReuniao reuniao={reuniao} podeEncerrar={alcanca(ator, 'reunioes')} /> : null}

        <div className="evc-painel-corpo evk" role="tabpanel">
          {ativa ? (
            <Barreira key={ativa.id} nome={ativa.rotulo}>
              <Suspense fallback={<Carregando texto={`Abrindo ${ativa.rotulo}...`} />}>
                <ativa.Tela />
              </Suspense>
            </Barreira>
          ) : (
            <Carregando texto="Carregando o escritório..." />
          )}
        </div>
      </aside>
    </>
  );
}
