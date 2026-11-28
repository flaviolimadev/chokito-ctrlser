/**
 * Lista de conversas do chat flutuante.
 * Ordem pensada para o dono achar rápido: quem roteia tudo (Diretor), a ponte com o terminal
 * (Claude Code), as reuniões ao vivo, as conversas com algo novo e, por fim, a empresa inteira
 * por setor para puxar assunto com qualquer um.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import type { AgenteResumo, Canal, ConversaResumo, Reuniao } from '../contrato';
import { inscreverEventos, useAgentes, useEstado, useSetores } from '../loja';
import { IconeBusca, IconeFechar } from '../ui/icones';
import { Botao, Carregando, Falha, Kicker, Retrato, Vazio, cx } from '../ui/kit';
import { horaCurta, rotuloDoDia } from './Balao';

export interface ListaProps {
  aoAbrir(canal: Canal, alvo?: string | null): void;
  aoFechar(): void;
}

interface Item {
  id: string;
  canal: Canal;
  alvo: string | null;
  nome: string;
  sub: string;
  previa: string;
  quando: string | null;
  naoLidas: number;
  agente: AgenteResumo | null;
  /** avatar de letra para canais que não são um agente. */
  letra?: string;
  tomLetra?: 'escuro' | 'acento';
  fixado?: boolean;
  aoVivo?: boolean;
  /** texto extra só para a busca (nome do setor). */
  busca: string;
}

/** Sem acento e em minúsculas, para a busca achar "criacao" em "Criação". */
function plano(t: string): string { return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

function quandoCurto(iso: string | null): string {
  if (!iso) return '';
  const dia = rotuloDoDia(iso);
  return dia === 'Hoje' ? horaCurta(iso) : dia;
}

function previaDe(c: ConversaResumo | undefined, padrao: string): string {
  if (!c?.ultima) return padrao;
  const texto = c.ultima.texto.replace(/\s+/g, ' ').trim();
  if (!texto) return padrao;
  return c.ultima.autor_tipo === 'dono' || c.ultima.autor_tipo === 'pessoa' ? `Você: ${texto}` : texto;
}

function estadoCurto(a: AgenteResumo): string {
  if (a.estado === 'livre') return 'livre';
  if (a.estado === 'trabalhando') return 'em tarefa';
  if (a.estado === 'reuniao') return 'em reunião';
  if (a.estado === 'convivencia') return 'na convivência';
  return 'respondendo';
}

function subDaReuniao(r: Reuniao): string {
  if (r.status === 'encerrando') return 'encerrando...';
  return `reunião ao vivo · ${r.participantes.length} ${r.participantes.length === 1 ? 'pessoa' : 'pessoas'}`;
}

function LinhaConversa({ item, aoAbrir }: { item: Item; aoAbrir: ListaProps['aoAbrir'] }) {
  return (
    <button type="button" className={cx('evc-item', item.fixado && 'fixado', item.naoLidas > 0 && 'novo')} onClick={() => aoAbrir(item.canal, item.alvo)}>
      <span className="evc-avatar">
        {item.letra
          ? <span className={cx('evc-letra', item.tomLetra)} aria-hidden="true">{item.letra}</span>
          : <Retrato arte={item.agente?.arte} nome={item.nome} tamanho={44} />}
        {item.agente ? <span className={cx('evc-ponto', item.agente.estado === 'livre' ? 'livre' : 'ocupado')} title={estadoCurto(item.agente)} /> : null}
        {item.aoVivo ? <span className="evc-ponto vivo" /> : null}
      </span>
      <span className="evc-item-meio">
        <span className="evc-item-topo">
          <span className="nome">{item.nome}</span>
          {item.quando ? <span className="quando">{quandoCurto(item.quando)}</span> : null}
        </span>
        <span className="sub">{item.sub}</span>
        <span className="evc-item-base">
          <span className="previa">{item.previa}</span>
          {item.naoLidas > 0 ? <span className="evc-selo-linha">{item.naoLidas > 99 ? '99+' : item.naoLidas}</span> : null}
        </span>
      </span>
    </button>
  );
}

export default function Lista({ aoAbrir, aoFechar }: ListaProps) {
  const estado = useEstado();
  const agentes = useAgentes();
  const setores = useSetores();
  const [conversas, setConversas] = useState<ConversaResumo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const vivo = useRef(true);

  const carregar = useCallback(async () => {
    try {
      const lista = await api.conversas.listar();
      if (!vivo.current) return;
      setConversas(lista); setErro(null);
    } catch (e) {
      if (vivo.current) setErro(e instanceof Error ? e.message : 'Não foi possível carregar as conversas.');
    }
  }, []);

  useEffect(() => {
    vivo.current = true;
    void carregar();
    // mensagem nova em qualquer conversa muda prévia e não lidas: relê a lista (juntando rajadas)
    let espera: ReturnType<typeof setTimeout> | null = null;
    const sair = inscreverEventos((ev) => {
      if (ev.tipo !== 'conversa.mensagem' && ev.tipo !== 'reuniao.fala' && ev.tipo !== 'reuniao.convocada' && ev.tipo !== 'reuniao.encerrada') return;
      if (espera) return;
      espera = setTimeout(() => { espera = null; void carregar(); }, 600);
    });
    return () => { vivo.current = false; sair(); if (espera) clearTimeout(espera); };
  }, [carregar]);

  const nomeSetor = useMemo(() => new Map(setores.map((s) => [s.chave, s.nome])), [setores]);
  const reuniao = estado?.reuniao ?? null;
  const motorOnline = estado?.motor.online ?? false;

  const { fixos, existentes, grupos, total } = useMemo(() => {
    const lista = conversas ?? [];
    const achar = (canal: Canal, alvo?: string) => lista.find((c) => c.canal === canal && (alvo === undefined || c.alvo_chave === alvo));
    const termo = plano(busca.trim());
    const passa = (i: Item) => !termo || plano(`${i.nome} ${i.sub} ${i.busca}`).includes(termo);

    const diretor = agentes.find((a) => a.chave === 'diretor') ?? null;
    const cDir = achar('diretor');
    const cCC = achar('claude-code');
    const fixos: Item[] = [
      { id: 'diretor', canal: 'diretor', alvo: null, nome: diretor?.nome ?? 'Diretor Geral', agente: diretor, fixado: true,
        letra: diretor ? undefined : 'DG', tomLetra: 'escuro',
        sub: 'Diretor Geral · fale com ele e ele roteia para a equipe', previa: previaDe(cDir, 'Peça qualquer coisa para a empresa.'),
        quando: cDir?.ultima?.criado_em ?? null, naoLidas: cDir?.nao_lidas ?? 0, busca: 'diretor geral' },
      { id: 'claude-code', canal: 'claude-code', alvo: null, nome: 'Claude Code', agente: null, letra: '>_', tomLetra: 'escuro',
        sub: 'o mesmo Claude do seu terminal, para qualquer pedido direto', previa: previaDe(cCC, 'Fale daqui como se estivesse no terminal.'),
        quando: cCC?.ultima?.criado_em ?? null, naoLidas: cCC?.nao_lidas ?? 0, busca: 'terminal remote control' },
    ];
    if (reuniao) {
      const canal: Canal = reuniao.tipo === 'sala-dono' ? 'sala-dono' : 'auditorio';
      const c = achar(canal);
      fixos.push({ id: canal, canal, alvo: null, nome: canal === 'auditorio' ? 'Auditório' : 'Sala do Dono', agente: null,
        letra: canal === 'auditorio' ? 'A' : 'S', tomLetra: 'acento', aoVivo: reuniao.status === 'andamento',
        sub: subDaReuniao(reuniao), previa: previaDe(c, 'A equipe está chegando...'),
        quando: c?.ultima?.criado_em ?? null, naoLidas: c?.nao_lidas ?? 0, busca: `reuniao grupo ${reuniao.pauta}` });
    }

    const porChave = new Map(agentes.map((a) => [a.chave, a]));
    const comConversa = new Set<string>();
    const existentes: Item[] = [];
    for (const c of lista) {
      if (c.canal !== 'agente' || !c.alvo_chave) continue;
      const a = porChave.get(c.alvo_chave) ?? null;
      // conversa sem nenhuma mensagem não é "existente": o agente continua na lista por setor
      if (!c.ultima && !c.nao_lidas) continue;
      comConversa.add(c.alvo_chave);
      existentes.push({ id: `c${c.id}`, canal: 'agente', alvo: c.alvo_chave, nome: a?.nome ?? c.titulo, agente: a,
        sub: a ? `${a.cargo} · ${estadoCurto(a)}` : 'não está mais na equipe', previa: previaDe(c, a?.cargo ?? ''),
        quando: c.ultima?.criado_em ?? null, naoLidas: c.nao_lidas, busca: a ? nomeSetor.get(a.setor_chave) ?? '' : '' });
    }
    existentes.sort((x, y) => (y.naoLidas - x.naoLidas) || (y.quando ?? '').localeCompare(x.quando ?? '') || x.nome.localeCompare(y.nome, 'pt-BR'));

    const restantes = agentes.filter((a) => a.status === 'ativo' && a.chave !== 'diretor' && !comConversa.has(a.chave));
    const ordemSetor = new Map(setores.map((s) => [s.chave, s.ordem]));
    const porSetor = new Map<string, Item[]>();
    for (const a of restantes) {
      const setor = nomeSetor.get(a.setor_chave) ?? a.setor_chave;
      const item: Item = { id: `a${a.chave}`, canal: 'agente', alvo: a.chave, nome: a.nome, agente: a,
        sub: `${a.cargo} · ${estadoCurto(a)}`, previa: a.atividade ?? 'Toque para iniciar a conversa.', quando: null, naoLidas: 0, busca: setor };
      if (!passa(item)) continue;
      const grupo = porSetor.get(a.setor_chave) ?? [];
      grupo.push(item);
      porSetor.set(a.setor_chave, grupo);
    }
    const grupos = [...porSetor.entries()]
      .sort((x, y) => (ordemSetor.get(x[0]) ?? 999) - (ordemSetor.get(y[0]) ?? 999))
      .map(([chave, itens]) => ({ chave, nome: nomeSetor.get(chave) ?? chave,
        // líder primeiro: é quem o dono mais procura dentro do setor
        itens: itens.sort((x, y) => Number(y.agente?.lider ?? false) - Number(x.agente?.lider ?? false) || x.nome.localeCompare(y.nome, 'pt-BR')) }));

    const f = fixos.filter(passa); const ex = existentes.filter(passa);
    return { fixos: f, existentes: ex, grupos, total: f.length + ex.length + grupos.reduce((n, g) => n + g.itens.length, 0) };
  }, [conversas, agentes, setores, nomeSetor, reuniao, busca]);

  const ativos = agentes.filter((a) => a.status === 'ativo').length;

  return (
    <div className="evc-coluna">
      <header className="evc-chat-topo">
        <div className="evc-chat-topo-texto">
          <h2 className="evc-titulo">Conversas</h2>
          <span className="evc-subtitulo">
            {estado ? `${ativos} ${ativos === 1 ? 'agente' : 'agentes'}` : 'sem dado'}
            {' · '}
            <span className={cx('evc-chat-motor', motorOnline ? 'on' : 'off')}>{estado ? (motorOnline ? 'motor online' : 'motor offline') : 'motor sem dado'}</span>
          </span>
        </div>
        <Botao variante="fantasma" icone={<IconeFechar />} aria-label="Fechar conversas" onClick={aoFechar} />
      </header>

      <label className="evc-busca">
        <IconeBusca tamanho={16} />
        <input type="search" value={busca} onChange={(ev) => setBusca(ev.target.value)} placeholder="Buscar por nome, cargo ou setor" aria-label="Buscar conversa" enterKeyHint="search" />
      </label>

      <div className="evc-rolagem">
        {erro && conversas === null ? <div className="evc-pad"><Falha mensagem={erro} aoTentar={() => { setErro(null); void carregar(); }} /></div> : null}
        {!erro && conversas === null ? <div className="evc-pad"><Carregando texto="Carregando conversas..." /></div> : null}
        {/* falha ao reler não esconde o que já estava na tela: só avisa */}
        {erro && conversas !== null ? <div className="evc-faixa" role="alert">Não foi possível atualizar a lista. {erro}</div> : null}

        {conversas !== null ? (
          <>
            {fixos.map((i) => <LinhaConversa key={i.id} item={i} aoAbrir={aoAbrir} />)}
            {existentes.length ? <Kicker neutro className="evc-secao">Conversas recentes</Kicker> : null}
            {existentes.map((i) => <LinhaConversa key={i.id} item={i} aoAbrir={aoAbrir} />)}
            {grupos.map((g) => (
              <section key={g.chave}>
                <Kicker neutro className="evc-secao">{g.nome} · {g.itens.length}</Kicker>
                {g.itens.map((i) => <LinhaConversa key={i.id} item={i} aoAbrir={aoAbrir} />)}
              </section>
            ))}
            {total === 0 ? (
              <div className="evc-pad">
                <Vazio titulo="Ninguém encontrado" texto={`Nada combina com "${busca.trim()}". Tente o nome, o cargo ou o setor.`}
                  acao={<Botao pequeno onClick={() => setBusca('')}>Limpar busca</Botao>} />
              </div>
            ) : null}
            {estado && !busca.trim() && ativos <= 1 && !existentes.length ? (
              <div className="evc-pad">
                <Vazio titulo="A equipe ainda está vazia" texto="Peça ao Diretor Geral o que precisa. Ele aciona o RH, que cria o setor e contrata os agentes." />
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
