/**
 * Uma conversa aberta: cabeçalho, balões, aviso do motor e o campo de envio.
 * A sincronia com o servidor mora em useMensagens. Aqui fica o que o dono sente: rolagem que
 * não pula enquanto ele lê o histórico, campo que cresce e resposta aparecendo enquanto é escrita.
 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import type { AgenteResumo, Canal, Mensagem, Reuniao } from '../contrato';
import { acoes, useAgentes, useEstado } from '../loja';
import { IconeEnviar, IconeFechar, IconePessoas, IconeVoltar } from '../ui/icones';
import { Botao, Carregando, Confirmar, Falha, Retrato, cx } from '../ui/kit';
import { Balao, chaveDoDia, rotuloDoDia } from './Balao';
import { useMensagens } from './useMensagens';

export interface ConversaProps {
  canal: Canal;
  alvo: string | null;
  aoVoltar(): void;
  aoFechar(): void;
}

/** distância do fim (em px) até onde ainda consideramos que o dono está acompanhando a conversa. */
const PERTO_DO_FIM = 90;
const MAX_LINHAS = 5;

function estadoDoAgente(a: AgenteResumo): string {
  if (a.status !== 'ativo') return 'fora da equipe';
  if (a.estado === 'livre') return 'livre';
  if (a.estado === 'trabalhando') return a.atividade ? `em tarefa: ${a.atividade}` : 'em tarefa';
  if (a.estado === 'reuniao') return 'em reunião';
  if (a.estado === 'convivencia') return 'na convivência';
  return 'respondendo';
}

function estadoDaReuniao(r: Reuniao | null, agentes: AgenteResumo[]): string {
  if (!r) return 'sem reunião agora';
  if (r.status === 'encerrando') return 'encerrando, a ata está sendo escrita';
  const falando = r.falando_chave ? agentes.find((a) => a.chave === r.falando_chave) : null;
  if (falando) return `${falando.nome} está falando...`;
  return `reunião ao vivo · ${r.participantes.length} ${r.participantes.length === 1 ? 'pessoa' : 'pessoas'}`;
}

export default function Conversa({ canal, alvo, aoVoltar, aoFechar }: ConversaProps) {
  const estado = useEstado();
  const agentes = useAgentes();
  const { conversa, mensagens, locais, carregando, erro, semConexao, abrir, enviar, reenviarLocal, reenviarAntesDe } = useMensagens(canal, alvo);

  const grupo = canal === 'auditorio' || canal === 'sala-dono';
  const chaveAgente = canal === 'agente' ? alvo : canal === 'diretor' ? 'diretor' : null;
  const agente = useMemo(() => (chaveAgente ? agentes.find((a) => a.chave === chaveAgente) ?? null : null), [agentes, chaveAgente]);
  const porChave = useMemo(() => new Map(agentes.map((a) => [a.chave, a])), [agentes]);
  const reuniaoAtual = estado?.reuniao ?? null;
  // a reunião só vale para este canal se for do mesmo tipo (auditório não encerra a da sala do dono)
  const reuniao = grupo && reuniaoAtual && reuniaoAtual.tipo === canal ? reuniaoAtual : null;
  const motorOffline = estado ? !estado.motor.online : false;

  const nome = grupo ? (canal === 'auditorio' ? 'Auditório' : 'Sala do Dono')
    : canal === 'claude-code' ? 'Claude Code'
    : agente?.nome ?? conversa?.titulo ?? (canal === 'diretor' ? 'Diretor Geral' : 'Agente');
  const cargo = grupo ? (reuniao?.pauta || 'reunião da equipe')
    : canal === 'claude-code' ? 'o mesmo Claude do seu terminal'
    : agente?.cargo ?? (canal === 'diretor' ? 'Diretor Geral' : '');
  const situacao = grupo ? estadoDaReuniao(reuniao, agentes)
    : canal === 'claude-code' ? (estado ? (motorOffline ? 'motor offline' : 'pronto') : 'sem dado')
    : agente ? estadoDoAgente(agente) : 'sem dado';

  const dica = grupo
    ? (reuniao ? 'A reunião vai começar assim que a equipe chegar. Fale quando quiser, a equipe responde.' : 'Nenhuma reunião em andamento. Convoque uma pelo botão no topo.')
    : canal === 'diretor' ? `Peça qualquer coisa. ${nome} decompõe em ações, entrega ao setor dono e aciona o RH se faltar equipe.`
    : canal === 'claude-code' ? 'Fale daqui como se estivesse no terminal. É o mesmo Claude Code da sua máquina, com acesso aos mesmos projetos e agentes.'
    : `Converse com ${nome}. ${agente?.cargo ? `Responde no papel de ${agente.cargo}.` : ''}`;
  const placeholder = grupo ? 'Falar com a equipe...' : canal === 'diretor' ? 'Ex.: quero um app de agendamento para clínicas' : 'Mensagem';

  /* ───────── rolagem ───────── */

  const rolagem = useRef<HTMLDivElement | null>(null);
  const noFim = useRef(true);
  const [temNovas, setTemNovas] = useState(false);
  const irAoFim = useCallback((suave = false) => {
    const el = rolagem.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: suave ? 'smooth' : 'auto' });
    noFim.current = true; setTemNovas(false);
  }, []);
  const aoRolar = () => {
    const el = rolagem.current;
    if (!el) return;
    noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < PERTO_DO_FIM;
    if (noFim.current && temNovas) setTemNovas(false);
  };
  // assinatura do fim da conversa: muda quando chega mensagem ou quando o texto parcial cresce
  const ultima = mensagens[mensagens.length - 1];
  const assinatura = `${mensagens.length}:${ultima?.id ?? 0}:${ultima?.texto.length ?? 0}:${ultima?.estado ?? ''}:${locais.length}`;
  const qtdLocais = useRef(0);
  useLayoutEffect(() => {
    // o dono acabou de enviar: sempre desce. Fora isso, só desce se ele já estava no fim
    const enviouAgora = locais.length > qtdLocais.current;
    qtdLocais.current = locais.length;
    if (noFim.current || enviouAgora) irAoFim();
    else setTemNovas(true);
  }, [assinatura, irAoFim, locais.length]);
  // teclado virtual abrindo encolhe a área: mantém o fim à vista se era lá que o dono estava
  useEffect(() => {
    const el = rolagem.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => { if (noFim.current) el.scrollTop = el.scrollHeight; });
    obs.observe(el);
    return () => obs.disconnect();
  }, [carregando]);

  /* ───────── campo de envio ───────── */

  const [texto, setTexto] = useState('');
  const campo = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = campo.current;
    if (!el) return;
    // mede o conteúdo e cresce até 5 linhas. Depois disso o próprio campo rola
    el.style.height = 'auto';
    const cs = window.getComputedStyle(el);
    const linha = parseFloat(cs.lineHeight) || 20;
    const extra = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    const teto = linha * MAX_LINHAS + extra;
    el.style.height = `${Math.min(el.scrollHeight + 2, teto)}px`;
    el.style.overflowY = el.scrollHeight + 2 > teto ? 'auto' : 'hidden';
  }, [texto]);
  // no desktop o cursor já entra no campo. No celular não: abriria o teclado por cima da conversa
  useEffect(() => {
    if (!carregando && !erro && window.matchMedia('(min-width: 721px)').matches) campo.current?.focus();
  }, [carregando, erro]);

  const semReuniao = grupo && (!reuniao || reuniao.status !== 'andamento');
  const podeEnviar = !!conversa && !semReuniao && texto.trim().length > 0;
  const mandar = () => {
    if (!podeEnviar) return;
    enviar(texto);
    setTexto('');
    campo.current?.focus();
  };

  /* ───────── encerrar reunião ───────── */

  const [confirmando, setConfirmando] = useState(false);
  const encerrar = async () => {
    if (!reuniao) return;
    await api.reunioes.encerrar(reuniao.id);
    setConfirmando(false);
    acoes.avisar('Reunião encerrando. A ata vira demandas e memória.');
  };

  const total = mensagens.length + locais.length;
  let diaAnterior = '';
  const separador = (m: { id: number; criado_em: string }) => {
    const dia = chaveDoDia(m.criado_em);
    if (!dia || dia === diaAnterior) return null;
    diaAnterior = dia;
    return <div className="evc-dia" key={`d${m.id}`}><span>{rotuloDoDia(m.criado_em)}</span></div>;
  };

  return (
    <div className="evc-coluna">
      <header className="evc-chat-topo conversa">
        <Botao variante="fantasma" icone={<IconeVoltar />} aria-label="Voltar para a lista" onClick={aoVoltar} />
        <button type="button" className="evc-quem-e" disabled={!agente} title={agente ? 'Abrir a ficha' : undefined}
          onClick={() => { if (agente) { acoes.selecionar({ tipo: 'agente', chave: agente.chave }); if (window.innerWidth <= 720) aoFechar(); } }}>
          <span className="evc-avatar">
            {agente ? <Retrato arte={agente.arte} nome={nome} tamanho={36} />
              : <span className={cx('evc-letra pequena', grupo ? 'acento' : 'escuro')} aria-hidden="true">{grupo ? nome[0] : canal === 'claude-code' ? '>_' : 'DG'}</span>}
            {agente ? <span className={cx('evc-ponto', agente.estado === 'livre' ? 'livre' : 'ocupado')} /> : null}
          </span>
          <span className="evc-chat-topo-texto">
            <span className="evc-nome">{nome}</span>
            <span className="evc-subtitulo">{cargo ? `${cargo} · ` : ''}{situacao}</span>
          </span>
        </button>
        {agente ? <Botao variante="fantasma" icone={<IconePessoas />} aria-label={`Abrir a ficha de ${nome}`} title="Abrir a ficha"
          onClick={() => { acoes.selecionar({ tipo: 'agente', chave: agente.chave }); if (window.innerWidth <= 720) aoFechar(); }} /> : null}
        <Botao variante="fantasma" icone={<IconeFechar />} aria-label="Fechar conversas" onClick={aoFechar} />
      </header>

      {reuniao && reuniao.status === 'andamento' ? (
        <div className="evc-barra-reuniao">
          <span className="pauta">{reuniao.pauta || 'Reunião em andamento'}</span>
          <Botao pequeno variante="perigo" onClick={() => setConfirmando(true)}>Encerrar reunião</Botao>
        </div>
      ) : null}
      {motorOffline ? (
        <div className="evc-faixa" role="status">
          Motor local offline. A mensagem fica na fila e será respondida quando o motor voltar. Para iniciar: <code className="evc-cod">motor/motor.sh iniciar</code>
        </div>
      ) : null}
      {semConexao ? <div className="evc-faixa fraca" role="status">Sem conexão com o servidor. Tentando de novo...</div> : null}

      <div className="evc-rolagem mensagens" ref={rolagem} onScroll={aoRolar}>
        {carregando ? <div className="evc-pad"><Carregando texto="Abrindo a conversa..." /></div> : null}
        {erro ? <div className="evc-pad"><Falha mensagem={erro} aoTentar={abrir} /></div> : null}
        {!carregando && !erro && total === 0 ? <div className="evc-dica">{dica}</div> : null}
        {mensagens.map((m: Mensagem) => {
          const minha = m.autor_tipo === 'dono' || m.autor_tipo === 'pessoa';
          const autor = m.autor_chave ? porChave.get(m.autor_chave) ?? null : (!grupo ? agente : null);
          return (
            <Fragment key={m.id}>
              {separador(m)}
              <Balao mensagem={m} minha={minha} grupo={grupo} autor={minha ? null : autor} nomePadrao={grupo ? 'A equipe' : nome}
                aoReenviar={m.estado === 'erro' && !minha ? () => reenviarAntesDe(m.id) : undefined} />
            </Fragment>
          );
        })}
        {locais.map((l) => (
          <Fragment key={l.id}>
            {separador(l)}
            <Balao minha grupo={grupo} autor={null} nomePadrao={nome} enviando={l.estado === 'enviando'}
              mensagem={{ id: l.id, conversa_id: conversa?.id ?? 0, autor_tipo: 'dono', autor_chave: null, autor_nome: null, texto: l.texto, anexos: [], estado: l.estado === 'erro' ? 'erro' : 'ok', criado_em: l.criado_em }}
              aoReenviar={l.estado === 'erro' ? () => reenviarLocal(l.id) : undefined} />
            {l.estado === 'erro' && l.motivo ? <div className="evc-motivo-local" role="alert">{l.motivo}</div> : null}
          </Fragment>
        ))}
      </div>

      {temNovas ? <button type="button" className="evc-novas" onClick={() => irAoFim(true)}>Novas mensagens</button> : null}

      <form className="evc-envio" onSubmit={(ev) => { ev.preventDefault(); mandar(); }}>
        <textarea ref={campo} className="evc-campo" rows={1} value={texto} placeholder={semReuniao ? 'Sem reunião em andamento' : placeholder}
          aria-label="Mensagem" disabled={!conversa || semReuniao} enterKeyHint="send" maxLength={8000}
          onChange={(ev) => setTexto(ev.target.value)}
          onKeyDown={(ev) => {
            // isComposing: teclado com composição (acentos, sugestões) usa Enter para confirmar a palavra
            if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing) { ev.preventDefault(); mandar(); }
          }} />
        <button type="submit" className="evc-enviar" disabled={!podeEnviar} aria-label="Enviar mensagem"><IconeEnviar tamanho={18} /></button>
      </form>

      {confirmando ? (
        <Confirmar perigo titulo="Encerrar a reunião?" texto="A equipe volta para as mesas e a ata é escrita. O que foi decidido vira demandas e memória."
          rotuloConfirmar="Encerrar reunião" aoConfirmar={encerrar} aoCancelar={() => setConfirmando(false)} />
      ) : null}
    </div>
  );
}
