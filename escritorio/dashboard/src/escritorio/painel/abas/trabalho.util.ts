/**
 * Apoio das abas Demandas, Automações e Reuniões: datas em português, carga de lista com os três
 * estados (carregando, vazio, erro) e a releitura quando chega evento do assunto da aba.
 * Fica ao lado das abas para que as três falem de tempo e de erro do mesmo jeito.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Demanda, Rotina, StatusDemanda } from '../../contrato';
import type { TomEtiqueta } from '../../ui/kit';
import { FUSO, instanteNoFuso } from '../../fuso';
import { inscreverEventos } from '../../loja';


export function textoDoErro(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Algo deu errado. Tente de novo.';
}

function data(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "12/11 às 09:00" no fuso da cena. Sem data válida devolve null (a tela mostra "sem dado"). */
export function dataHora(iso: string | null | undefined): string | null {
  const d = data(iso);
  if (!d) return null;
  const dia = d.toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

/** Tempo relativo curto ("há 5 min", "em 2 h"). Serve para passado e para a próxima execução. */
export function tempoRelativo(iso: string | null | undefined, agora: number = Date.now()): string | null {
  const d = data(iso);
  if (!d) return null;
  const diff = d.getTime() - agora;
  const min = Math.round(Math.abs(diff) / 60000);
  if (min < 1) return 'agora';
  const quanto = min < 60 ? `${min} min` : min < 1440 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} d`;
  return diff < 0 ? `há ${quanto}` : `em ${quanto}`;
}

const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
export const DIAS_CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/** Quando a rotina roda, em linguagem de gente ("todo dia às 09:00"). */
export function quandoRoda(r: Pick<Rotina, 'tipo' | 'horario' | 'dias_semana' | 'data_unica' | 'intervalo_min'>): string {
  const hora = r.horario ? ` às ${r.horario}` : '';
  if (r.tipo === 'diaria') return `todo dia${hora}`;
  if (r.tipo === 'semanal') {
    const dias = [...new Set(r.dias_semana)].filter((n) => n >= 1 && n <= 7).sort((a, b) => a - b);
    if (dias.length === 0) return 'sem dia definido';
    if (dias.length === 7) return `todo dia${hora}`;
    // sábado e domingo são masculinos: "todo sábado", "toda segunda"
    const artigo = dias[0] >= 6 ? 'todo' : 'toda';
    return `${artigo} ${juntar(dias.map((n) => DIAS[n - 1]))}${hora}`;
  }
  if (r.tipo === 'intervalo') {
    const n = r.intervalo_min;
    if (!n) return 'sem intervalo definido';
    return n === 1 ? 'a cada minuto' : `a cada ${n} minutos`;
  }
  const quando = dataHora(r.data_unica);
  return quando ? `uma vez, em ${quando}` : 'uma vez, sem data definida';
}

/** Data ("AAAA-MM-DD") e hora ("HH:MM") no fuso da cena viram o instante que o servidor grava. */
export function instanteNoFusoDaCena(dia: string, hora: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia); const h = /^(\d{2}):(\d{2})$/.exec(hora);
  if (!m || !h) return null;
  const d = new Date(instanteNoFuso(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(h[1]), Number(h[2])));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** O caminho inverso, para preencher o formulário de edição. */
export function partesNoFusoDaCena(iso: string | null | undefined): { dia: string; hora: string } {
  const d = data(iso);
  if (!d) return { dia: '', hora: '' };
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const v = (tipo: string) => p.find((x) => x.type === tipo)?.value ?? '';
  return { dia: `${v('year')}-${v('month')}-${v('day')}`, hora: `${v('hour')}:${v('minute')}` };
}

export interface Lista<T> { dados: T | null; carregando: boolean; erro: string | null; recarregar: () => void }

/**
 * Carrega um dado da API e relê quando chega evento cujo tipo começa com um dos prefixos.
 * A releitura espera 400ms: uma demanda costuma soltar vários eventos seguidos e uma chamada basta.
 */
export function useLista<T>(buscar: () => Promise<T>, prefixos: string[], chave: unknown = null): Lista<T> {
  const [dados, setDados] = useState<T | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;
  const pedido = useRef(0);

  const recarregar = useCallback(() => {
    const meu = ++pedido.current;
    buscarRef.current().then(
      (d) => { if (meu === pedido.current) { setDados(d); setErro(null); setCarregando(false); } },
      (e: unknown) => { if (meu === pedido.current) { setErro(textoDoErro(e)); setCarregando(false); } },
    );
  }, []);

  useEffect(() => {
    setDados(null); setErro(null); setCarregando(true);
    recarregar();
  }, [recarregar, chave]);

  const alvo = prefixos.join('|');
  useEffect(() => {
    const lista = alvo.split('|');
    let espera: ReturnType<typeof setTimeout> | null = null;
    const sair = inscreverEventos((ev) => {
      if (!lista.some((p) => ev.tipo.startsWith(p))) return;
      if (espera) clearTimeout(espera);
      espera = setTimeout(recarregar, 400);
    });
    return () => { sair(); if (espera) clearTimeout(espera); };
  }, [alvo, recarregar]);

  return { dados, carregando, erro, recarregar };
}

/* ───────── demandas: rótulos que a lista e o detalhe compartilham ───────── */

export const ROTULO_STATUS: Record<StatusDemanda, string> = {
  nova: 'Nova', triagem: 'Triagem', fila: 'Fila', andamento: 'Em andamento', aguardando: 'Aguardando você',
  concluida: 'Concluída', falhou: 'Falhou', cancelada: 'Cancelada',
};

export const TOM_STATUS: Record<StatusDemanda, TomEtiqueta> = {
  nova: 'neutro', triagem: 'neutro', fila: 'neutro', andamento: 'acento', aguardando: 'cheio',
  concluida: 'ok', falhou: 'alerta', cancelada: 'neutro',
};

export const ROTULO_ORIGEM: Record<Demanda['origem'], string> = {
  painel: 'Painel', chat: 'Chat', reuniao: 'Reunião', rotina: 'Rotina',
  'claude-code': 'Claude Code', agente: 'Outro agente',
};

/** A data que conta para a linha: quando terminou, senão quando começou, senão quando foi criada. */
export function marco(d: Demanda): string {
  return d.concluido_em ?? d.iniciado_em ?? d.criado_em;
}
