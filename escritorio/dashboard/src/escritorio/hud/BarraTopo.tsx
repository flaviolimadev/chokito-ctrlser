/**
 * Barra de topo do escritório: marca (nome vindo do config.json), relógio no fuso da cena, selo do motor, zoom e as ações
 * globais. No celular as ações viram um menu, porque cinco botões não cabem em 390px.
 */
import { useEffect, useState } from 'react';
import { SO_LEITURA } from '../casa';
import type { Ator, MotorStatus, Permissao } from '../contrato';
import { FUSO } from '../fuso';
import { acoes, type NomeModal } from '../loja';
import { sair } from '../sessao';
import { Botao, Etiqueta } from '../ui/kit';
import { IconeFechar, IconeMais, IconeMegafone, IconePessoas } from '../ui/icones';
import MotorSelo from './MotorSelo';

function periodo(hora: number): string {
  if (hora < 6) return 'Madrugada';
  if (hora < 12) return 'Manhã';
  if (hora < 18) return 'Tarde';
  return 'Noite';
}

/** Hora no fuso da cena (config.json), seja qual for o fuso do aparelho. */
function agoraNoFuso(): { rotulo: string; periodo: string } {
  const partes = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const h = Number(partes.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const m = partes.find((p) => p.type === 'minute')?.value ?? '00';
  return { rotulo: `${String(h).padStart(2, '0')}:${m}`, periodo: periodo(h) };
}

function useRelogio() {
  const [agora, setAgora] = useState(agoraNoFuso);
  useEffect(() => {
    // confere a cada 5s mas só troca o estado quando o minuto vira, para não redesenhar a barra à toa
    const t = window.setInterval(() => {
      const n = agoraNoFuso();
      setAgora((a) => (a.rotulo === n.rotulo ? a : n));
    }, 5000);
    return () => window.clearInterval(t);
  }, []);
  return agora;
}

/** O dono pode tudo. A pessoa convidada só vê o botão que a permissão dela alcança. */
function pode(ator: Ator | null, permissao: Permissao): boolean {
  if (!ator) return false;
  return ator.tipo === 'dono' || ator.permissoes.includes(permissao);
}

export interface BarraTopoProps {
  nome: string;
  ator: Ator | null;
  motor: MotorStatus | null;
  zoom: number | null;
  aoZoom(direcao: 1 | -1): void;
}

export default function BarraTopo({ nome, ator, motor, zoom, aoZoom }: BarraTopoProps) {
  const relogio = useRelogio();
  const [menu, setMenu] = useState(false);
  const dono = ator?.tipo === 'dono';

  const abrir = (nome: NomeModal) => { setMenu(false); acoes.abrirModal(nome); };

  // nesta casa (SO_LEITURA) a barra não tem ações: reunião, demanda, setor e funcionário dependem
  // de escrita ou de dado que o servidor local não tem, e não existe login para "Sair" nem painel clássico
  const botoes = SO_LEITURA ? null : (
    <>
      {pode(ator, 'reunioes') ? <Botao pequeno icone={<IconeMegafone tamanho={15} />} onClick={() => abrir('convocar-reuniao')}>Convocar reunião</Botao> : null}
      {pode(ator, 'instruir') ? <Botao pequeno icone={<IconeMais tamanho={15} />} onClick={() => abrir('nova-demanda')}>Nova demanda</Botao> : null}
      {pode(ator, 'rh') ? <Botao pequeno onClick={() => abrir('novo-setor')}>Novo setor</Botao> : null}
      {pode(ator, 'rh') ? <Botao pequeno variante="primario" icone={<IconePessoas tamanho={15} />} onClick={() => abrir('novo-funcionario')}>Novo funcionário</Botao> : null}
    </>
  );

  return (
    <header className="evc-topo">
      <div className="evc-marca">
        <strong>{nome}</strong>
        <span className="evk-kicker">Escritório virtual</span>
      </div>

      <div className="evc-relogio" title={`Fuso horário ${FUSO}`}>
        <span className="hora">{relogio.rotulo}</span>
        <Etiqueta tom="neutro">{relogio.periodo}</Etiqueta>
      </div>

      <MotorSelo motor={motor} />

      <div className="evc-zoom" role="group" aria-label="Zoom do mapa">
        <button type="button" aria-label="Afastar" onClick={() => aoZoom(-1)}>−</button>
        <button type="button" className="encaixar" title="Encaixar o escritório na tela" onClick={() => acoes.encaixar()}>
          {zoom ? `${Math.round(zoom * 100)}%` : 'Encaixar'}
        </button>
        <button type="button" aria-label="Aproximar" onClick={() => aoZoom(1)}>+</button>
      </div>

      <div className="evc-espaco" />

      {botoes ? <nav className="evc-acoes" aria-label="Ações do escritório">{botoes}</nav> : null}

      {SO_LEITURA ? null : (
        <div className="evc-conta">
          {dono ? <a className="evc-link" href="/inicio">Painel clássico</a> : null}
          <Botao pequeno variante="fantasma" onClick={sair}>Sair</Botao>
        </div>
      )}

      <button type="button" className="evc-menu-botao" aria-expanded={menu} aria-label={menu ? 'Fechar menu' : 'Abrir menu'} onClick={() => setMenu((m) => !m)}>
        {menu ? <IconeFechar tamanho={18} /> : <span className="tracos" aria-hidden="true"><i /><i /><i /></span>}
      </button>

      {menu ? (
        <div className="evc-menu">
          {ator ? <span className="evk-kicker neutro">{ator.nome}{dono ? ' · dono' : ' · pessoa convidada'}</span> : null}
          {botoes ? <div className="evc-menu-lista">{botoes}</div> : null}
          <div className="evc-menu-zoom">
            <Botao pequeno onClick={() => aoZoom(-1)}>Afastar</Botao>
            <Botao pequeno onClick={() => { acoes.encaixar(); setMenu(false); }}>Encaixar</Botao>
            <Botao pequeno onClick={() => aoZoom(1)}>Aproximar</Botao>
          </div>
          {SO_LEITURA ? null : (
            <div className="evc-menu-lista">
              {dono ? <a className="evk-botao secundario pequeno" href="/inicio">Painel clássico</a> : null}
              <Botao pequeno variante="perigo" onClick={sair}>Sair</Botao>
            </div>
          )}
        </div>
      ) : null}
    </header>
  );
}
