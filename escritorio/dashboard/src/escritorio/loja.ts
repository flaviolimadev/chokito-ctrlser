/**
 * Loja global do Escritório Virtual: o estado vindo do servidor, o pulso e a navegação da tela.
 * Sem biblioteca: useSyncExternalStore em cima de variáveis de módulo. Cada fatia (estado, eventos,
 * ui, carga, avisos) é trocada por um objeto NOVO quando muda, para o React comparar por referência.
 */
import { useSyncExternalStore } from 'react';
import { api, emMock } from './api';
import { aplicarEvento, aplicarPulso, pedeReleitura } from './loja.eventos';
import type { AgenteResumo, Canal, EstadoEscritorio, Evento, Setor } from './contrato';
import { temSessao } from './sessao';

export type Selecao = { tipo: 'setor' | 'agente'; chave: string } | null;
export type Aba = 'setores' | 'demandas' | 'automacoes' | 'reunioes' | 'memoria' | 'registro';
export type NomeModal = 'nova-demanda' | 'convocar-reuniao' | 'novo-setor' | 'novo-funcionario';
export type Comando = { tipo: 'focar-setor' | 'seguir-agente' | 'encaixar'; chave?: string };
export interface Ui {
  selecao: Selecao; aba: Aba; painelAberto: boolean;
  chat: { aberto: boolean; conversa: { canal: Canal; alvo: string | null } | null };
  modal: { nome: NomeModal; dados: Record<string, unknown> } | null;
}
export interface Aviso { id: number; texto: string; tipo: 'ok' | 'erro' }

const ABAS: Aba[] = ['setores', 'demandas', 'automacoes', 'reunioes', 'memoria', 'registro'];
const CHAVE_ABA = 'escritorio_v2_aba';
const MAX_EVENTOS = 200;
const SEM_AGENTES: AgenteResumo[] = [];
const SEM_SETORES: Setor[] = [];

/* ───────── fatias ───────── */

let estado: EstadoEscritorio | null = null;
let carga: { carregando: boolean; erro: string | null } = { carregando: true, erro: null };
let eventos: Evento[] = [];
let avisos: Aviso[] = [];
// valor inicial igual no servidor e no navegador (a preferência salva só entra no iniciar,
// senão a hidratação do React acusa diferença)
let ui: Ui = { selecao: null, aba: 'setores', painelAberto: true, chat: { aberto: false, conversa: null }, modal: null };

const ouvintes = new Set<() => void>();
const ouvintesEvento = new Set<(e: Evento) => void>();
const ouvintesComando = new Set<(c: Comando) => void>();

function avisarOuvintes(): void { for (const f of ouvintes) f(); }
function assinar(f: () => void): () => void { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
function mudarUi(parte: Partial<Ui>): void { ui = { ...ui, ...parte }; avisarOuvintes(); }
function comandar(c: Comando): void { for (const f of ouvintesComando) f(c); }

/* ───────── ciclo de vida e pulso ───────── */

let rodando = false;
let relogio: ReturnType<typeof setTimeout> | null = null;
let releitura: ReturnType<typeof setTimeout> | null = null;
let cursor = 0;
let falhas = 0;

function comSessao(): boolean { return temSessao() || emMock(); }

async function carregarEstado(): Promise<void> {
  try {
    const novo = await api.estado();
    estado = novo;
    cursor = Math.max(cursor, novo.cursor);
    carga = { carregando: false, erro: null };
  } catch (err) {
    carga = { carregando: false, erro: err instanceof Error ? err.message : 'Não foi possível carregar o escritório.' };
  }
  avisarOuvintes();
}

/** Relê /estado um pouco depois: junta vários eventos seguidos em uma leitura só. */
function agendarReleitura(): void {
  if (releitura) return;
  releitura = setTimeout(() => { releitura = null; if (rodando) void carregarEstado(); }, 1500);
}

function agendarPulso(ms?: number): void {
  if (relogio) clearTimeout(relogio);
  if (!rodando) return;
  // aba oculta gasta metade: ninguém está olhando, mas a cena não pode acordar atrasada demais
  const base = typeof document !== 'undefined' && document.hidden ? 4000 : 2000;
  // falha seguida espaça as tentativas (até 15s) para não martelar um servidor caído
  relogio = setTimeout(() => void pulsar(), ms ?? Math.min(base * (1 + falhas), 15000));
}

async function pulsar(): Promise<void> {
  if (!rodando) return;
  if (!comSessao()) { parar(); return; }
  if (!estado) { await carregarEstado(); agendarPulso(); return; }
  try {
    const p = await api.pulso(cursor);
    if (!rodando) return;
    falhas = 0;
    cursor = Math.max(cursor, p.cursor);
    let reler = p.recarregar;
    let novo = estado;
    for (const ev of p.eventos) {
      novo = aplicarEvento(novo, ev);
      if (pedeReleitura(ev)) reler = true;
    }
    estado = aplicarPulso(novo, p, cursor);
    if (p.eventos.length) {
      // mais novo primeiro, como o Registro mostra
      eventos = [...p.eventos].reverse().concat(eventos).slice(0, MAX_EVENTOS);
    }
    if (carga.erro) carga = { carregando: false, erro: null };
    avisarOuvintes();
    for (const ev of p.eventos) for (const f of ouvintesEvento) f(ev);
    if (p.recarregar) await carregarEstado(); else if (reler) agendarReleitura();
  } catch (err) {
    falhas += 1;
    // uma falha isolada não merece faixa de erro. A partir da terceira, avisa.
    if (falhas >= 3) { carga = { carregando: false, erro: err instanceof Error ? err.message : 'Sem conexão com o servidor.' }; avisarOuvintes(); }
  }
  agendarPulso();
}

function aoMudarVisibilidade(): void {
  // voltou para a aba: pulsa já, sem esperar os 4 segundos do modo oculto
  if (rodando && !document.hidden) agendarPulso(0);
}

export function iniciar(): void {
  if (rodando || typeof window === 'undefined') return;
  if (!comSessao()) { carga = { carregando: false, erro: null }; avisarOuvintes(); return; }
  rodando = true;
  falhas = 0;
  try {
    const salva = window.localStorage.getItem(CHAVE_ABA) as Aba | null;
    // no celular o painel começa fechado para a cena aparecer inteira
    ui = { ...ui, aba: salva && ABAS.includes(salva) ? salva : ui.aba, painelAberto: window.innerWidth >= 900 };
  } catch { /* armazenamento bloqueado: segue com o padrão */ }
  carga = { carregando: true, erro: null };
  avisarOuvintes();
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  void carregarEstado().then(() => {
    if (!rodando) return;
    void api.registro({ limite: MAX_EVENTOS }).then((lista) => {
      // o histórico só preenche o que o pulso ainda não trouxe
      const vistos = new Set(eventos.map((x) => x.id));
      eventos = eventos.concat(lista.filter((x) => !vistos.has(x.id))).sort((a, b) => b.id - a.id).slice(0, MAX_EVENTOS);
      avisarOuvintes();
    }).catch(() => { /* sem histórico o Registro começa vazio e enche com o pulso */ });
    agendarPulso();
  });
}

export function parar(): void {
  rodando = false;
  if (relogio) clearTimeout(relogio);
  if (releitura) clearTimeout(releitura);
  relogio = null; releitura = null;
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', aoMudarVisibilidade);
}

/* ───────── hooks ───────── */

const lerEstado = () => estado;
const lerCarga = () => carga;
const lerEventos = () => eventos;
const lerUi = () => ui;
const lerAvisos = () => avisos;

export function useEstado(): EstadoEscritorio | null { return useSyncExternalStore(assinar, lerEstado, lerEstado); }
export function useCarga(): { carregando: boolean; erro: string | null } { return useSyncExternalStore(assinar, lerCarga, lerCarga); }
export function useAgentes(): AgenteResumo[] { return useEstado()?.agentes ?? SEM_AGENTES; }
export function useAgente(chave: string | null): AgenteResumo | null {
  const lista = useAgentes();
  return chave ? lista.find((a) => a.chave === chave) ?? null : null;
}
export function useSetores(): Setor[] { return useEstado()?.setores ?? SEM_SETORES; }
export function useSetor(chave: string | null): Setor | null {
  const lista = useSetores();
  return chave ? lista.find((s) => s.chave === chave) ?? null : null;
}
export function useEventos(): Evento[] { return useSyncExternalStore(assinar, lerEventos, lerEventos); }
export function useUi(): Ui { return useSyncExternalStore(assinar, lerUi, lerUi); }
export function useSelecao(): Selecao { return useUi().selecao; }
/** Avisos rápidos na tela (quem desenha é a casca, em hud/Avisos.tsx). */
export function useAvisos(): Aviso[] { return useSyncExternalStore(assinar, lerAvisos, lerAvisos); }

/* ───────── ações ───────── */

let proximoAviso = 1;

export const acoes = {
  selecionar(s: Selecao): void {
    // selecionar algo na cena abre o painel no detalhe certo (a aba Setores mostra setor e agente)
    if (s) mudarUi({ selecao: s, aba: 'setores', painelAberto: true });
    else mudarUi({ selecao: null });
  },
  abrirAba(a: Aba): void {
    try { window.localStorage.setItem(CHAVE_ABA, a); } catch { /* preferência é opcional */ }
    mudarUi({ aba: a, painelAberto: true, selecao: a === 'setores' ? ui.selecao : null });
  },
  alternarPainel(aberto?: boolean): void { mudarUi({ painelAberto: aberto ?? !ui.painelAberto }); },
  abrirConversa(canal: Canal, alvo: string | null = null): void { mudarUi({ chat: { aberto: true, conversa: { canal, alvo } } }); },
  /** abre o chat na lista de conversas (sem escolher uma). */
  abrirChat(): void { mudarUi({ chat: { aberto: true, conversa: null } }); },
  fecharChat(): void { mudarUi({ chat: { aberto: false, conversa: ui.chat.conversa } }); },
  abrirModal(nome: NomeModal, dados: Record<string, unknown> = {}): void { mudarUi({ modal: { nome, dados } }); },
  fecharModal(): void { mudarUi({ modal: null }); },
  focarSetor(chave: string): void { comandar({ tipo: 'focar-setor', chave }); },
  seguirAgente(chave: string): void { comandar({ tipo: 'seguir-agente', chave }); },
  encaixar(): void { comandar({ tipo: 'encaixar' }); },
  async recarregar(): Promise<void> { await carregarEstado(); },
  avisar(texto: string, tipo: 'ok' | 'erro' = 'ok'): void {
    const id = proximoAviso++;
    avisos = [...avisos, { id, texto, tipo }].slice(-4);
    avisarOuvintes();
    // erro fica mais tempo na tela: precisa ser lido
    setTimeout(() => acoes.dispensarAviso(id), tipo === 'erro' ? 7000 : 4000);
  },
  dispensarAviso(id: number): void {
    if (!avisos.some((a) => a.id === id)) return;
    avisos = avisos.filter((a) => a.id !== id);
    avisarOuvintes();
  },
};

/** A cena ouve cada evento novo (balão, caminhada). */
export function inscreverEventos(fn: (e: Evento) => void): () => void {
  ouvintesEvento.add(fn);
  return () => { ouvintesEvento.delete(fn); };
}

/** A câmera da cena ouve os comandos de foco. */
export function inscreverComandos(fn: (c: Comando) => void): () => void {
  ouvintesComando.add(fn);
  return () => { ouvintesComando.delete(fn); };
}
