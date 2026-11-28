/**
 * Aba Registro: tudo que aconteceu no escritório, mais novo primeiro.
 * No topo, só para o dono, fica o interruptor geral: é o freio de emergência da operação inteira,
 * por isso desligar pede confirmação e a tela diz com todas as letras o que para de acontecer.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api';
import { SO_LEITURA } from '../../casa';
import type { Evento } from '../../contrato';
import { acoes, inscreverEventos, useAgentes, useEstado, useSetores } from '../../loja';
import { Alternador, Botao, Carregando, Confirmar, Etiqueta, Falha, Kicker, Retrato, Selecao, Vazio } from '../../ui/kit';
import './memoria.css';
import { FUSO } from '../../fuso';

const PASSO = 100;
/** O servidor não pagina por cursor nesta rota: carregar mais é pedir um limite maior, até este teto. */
const TETO = 500;
const msg = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

const FORMATO_HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: FUSO });
const FORMATO_DIA = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: FUSO });
const FORMATO_CHAVE = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO });

function data(texto: string): Date | null {
  const d = new Date(texto);
  return Number.isNaN(d.getTime()) ? null : d;
}

function Interruptor() {
  const estado = useEstado();
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  if (!estado || estado.ator.tipo !== 'dono') return null;
  const ligado = estado.ligado;

  async function definir(valor: boolean) {
    await api.interruptor.definir(valor);
    await acoes.recarregar();
    acoes.avisar(valor ? 'Escritório ligado. A equipe voltou ao trabalho.' : 'Escritório desligado. Nenhum trabalho novo será criado.');
  }
  async function ligar() {
    setOcupado(true);
    try { await definir(true); } catch (e) { acoes.avisar(msg(e, 'Não foi possível ligar o escritório.'), 'erro'); } finally { setOcupado(false); }
  }

  return (
    <section className={ligado ? 'evm-interruptor' : 'evm-interruptor desligado'} aria-label="Interruptor geral do escritório">
      <Kicker neutro>Interruptor geral</Kicker>
      <div className="evm-fila entre">
        <span className="estado">{ligado ? 'Escritório ligado' : 'Escritório desligado'}</span>
        <Alternador ligado={ligado} desativado={ocupado} rotulo={ligado ? 'Ligado' : 'Desligado'}
          aoMudar={(v) => { if (v) void ligar(); else setConfirmando(true); }} />
      </div>
      <p className="evm-texto">
        {ligado
          ? 'Ligado: demandas, rotinas, conversas e a convivência funcionam normalmente. Desligado, nenhum trabalho novo é criado nem executado.'
          : 'Desligado: nenhum trabalho novo é criado nem executado. Rotinas não disparam, o motor não pega nada da fila e os agentes não respondem. Ligue de novo para a equipe voltar.'}
      </p>
      {confirmando ? (
        <Confirmar perigo titulo="Desligar o escritório?" rotuloConfirmar="Desligar tudo"
          texto="Com o escritório desligado nenhum trabalho novo é criado nem executado: demandas, rotinas agendadas, conversas com os agentes e a roda de convivência ficam parados até você ligar de novo. O que já foi entregue continua guardado."
          aoCancelar={() => setConfirmando(false)}
          aoConfirmar={async () => { await definir(false); setConfirmando(false); }} />
      ) : null}
    </section>
  );
}

export default function AbaRegistro() {
  const agentes = useAgentes();
  const setores = useSetores();
  const [setor, setSetor] = useState('');
  const [agente, setAgente] = useState('');
  const [limite, setLimite] = useState(PASSO);
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [buscandoMais, setBuscandoMais] = useState(false);
  const [temMais, setTemMais] = useState(false);
  const pedido = useRef(0);

  const carregar = useCallback((quanto: number) => {
    // só a resposta do pedido mais novo vale: trocar de filtro rápido não pode misturar listas
    const meu = ++pedido.current;
    setErro(null);
    api.registro({ limite: quanto, setor: setor || undefined, agente: agente || undefined })
      .then((lista) => { if (meu !== pedido.current) return; setEventos(lista); setTemMais(lista.length >= quanto && quanto < TETO); })
      .catch((e) => { if (meu === pedido.current) setErro(msg(e, 'Não foi possível carregar o registro.')); })
      .finally(() => { if (meu === pedido.current) setBuscandoMais(false); });
  }, [setor, agente]);

  // filtro novo: volta para a primeira página
  useEffect(() => { setEventos(null); setLimite(PASSO); carregar(PASSO); return () => { pedido.current++; }; }, [carregar]);

  // evento ao vivo entra no topo sem refazer a busca (respeitando o filtro escolhido)
  useEffect(() => inscreverEventos((ev) => {
    if (setor && ev.setor_chave !== setor) return;
    if (agente && ev.agente_chave !== agente) return;
    setEventos((atual) => (atual && !atual.some((x) => x.id === ev.id) ? [ev, ...atual] : atual));
  }), [setor, agente]);

  const porChave = useMemo(() => new Map(agentes.map((a) => [a.chave, a])), [agentes]);
  const nomeSetor = useMemo(() => new Map(setores.map((s) => [s.chave, s.nome])), [setores]);
  const opcoesSetor = useMemo(() => [...setores].sort((a, b) => a.ordem - b.ordem).map((s) => ({ valor: s.chave, rotulo: s.nome })), [setores]);
  const opcoesAgente = useMemo(() => agentes.filter((a) => !setor || a.setor_chave === setor)
    .map((a) => ({ valor: a.chave, rotulo: `${a.nome} · ${a.cargo}` })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR')), [agentes, setor]);

  const filtrado = !!(setor || agente);
  let diaAnterior = '';

  return (
    <div className="evk evm">
      <div>
        <Kicker>Histórico</Kicker>
        <h2 className="evm-titulo">Registro do escritório</h2>
        <p className="evm-texto">Tudo que aconteceu, do mais novo para o mais antigo. Chega ao vivo, sem precisar atualizar.</p>
      </div>

      {/* o interruptor geral é escrita: nesta casa não há o que desligar pela tela */}
      {SO_LEITURA ? null : <Interruptor />}

      <div className="evm-duas">
        <Selecao rotulo="Setor" vazio="Todos os setores" valor={setor} opcoes={opcoesSetor}
          // o agente escolhido pode não ser do setor novo: limpa para o filtro não ficar impossível
          aoMudar={(v) => { setSetor(v); if (agente && v && porChave.get(agente)?.setor_chave !== v) setAgente(''); }} />
        <Selecao rotulo="Agente" vazio="Todos os agentes" valor={agente} opcoes={opcoesAgente} aoMudar={setAgente} />
      </div>

      {erro && !eventos ? <Falha mensagem={erro} aoTentar={() => carregar(limite)} />
        : !eventos ? <Carregando texto="Carregando o registro..." />
        : !eventos.length ? (
          filtrado
            ? <Vazio titulo="Nada com este filtro" texto="Nenhum acontecimento para o setor ou agente escolhido." acao={<Botao pequeno onClick={() => { setSetor(''); setAgente(''); }}>Limpar filtros</Botao>} />
            : <Vazio titulo="Nada aconteceu ainda" texto={SO_LEITURA ? 'Cada passo da equipe no Claude Code aparece aqui na hora.' : 'Crie uma demanda ou converse com o Diretor Geral. Cada passo da equipe aparece aqui na hora.'}
                acao={SO_LEITURA ? undefined : <Botao pequeno variante="primario" onClick={() => acoes.abrirModal('nova-demanda')}>Nova demanda</Botao>} />
        ) : (
          <>
            {erro ? <Falha mensagem={erro} aoTentar={() => carregar(limite)} /> : null}
            <div>
              {eventos.map((ev) => {
                const d = data(ev.criado_em);
                const dia = d ? FORMATO_CHAVE.format(d) : '';
                const novoDia = dia !== diaAnterior;
                diaAnterior = dia;
                const quem = ev.agente_chave ? porChave.get(ev.agente_chave) ?? null : null;
                const setorDoEvento = ev.setor_chave ? nomeSetor.get(ev.setor_chave) ?? ev.setor_chave : null;
                return (
                  <div key={ev.id}>
                    {novoDia && d ? <div className="evm-secao-topo" style={{ marginTop: 10 }}><h3>{FORMATO_DIA.format(d)}</h3></div> : null}
                    <div className="evm-evento">
                      <span className="hora">{d ? FORMATO_HORA.format(d) : 'sem dado'}</span>
                      {quem
                        ? <button type="button" onClick={() => acoes.selecionar({ tipo: 'agente', chave: quem.chave })} aria-label={`Abrir a ficha de ${quem.nome}`}
                            style={{ border: 0, padding: 0, background: 'none', cursor: 'pointer', flex: 'none' }}><Retrato arte={quem.arte} nome={quem.nome} tamanho={28} /></button>
                        : <span className="evm-vago" aria-hidden="true" />}
                      <div className="corpo">
                        <span className="txt">{ev.texto}</span>
                        <span className="evm-fila">
                          {quem ? <span className="evm-meta">{quem.nome}</span> : ev.agente_chave ? <span className="evm-meta">{ev.agente_chave}</span> : null}
                          {setorDoEvento ? <Etiqueta>{setorDoEvento}</Etiqueta> : null}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="evm-fila entre">
              <span className="evm-meta">{eventos.length} {eventos.length === 1 ? 'acontecimento' : 'acontecimentos'} na tela</span>
              {temMais ? (
                <Botao pequeno carregando={buscandoMais} onClick={() => { const novo = Math.min(TETO, limite + PASSO); setBuscandoMais(true); setLimite(novo); carregar(novo); }}>Carregar mais</Botao>
              ) : <span className="evm-meta">{limite >= TETO && eventos.length >= TETO ? 'Limite da tela atingido. Use os filtros para ver mais antigos.' : 'Fim do registro.'}</span>}
            </div>
          </>
        )}
    </div>
  );
}
