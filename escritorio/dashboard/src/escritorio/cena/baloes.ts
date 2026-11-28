/**
 * Cena · BALÕES e PLACAS (tudo que é texto por cima do mundo).
 *
 * São desenhados em pixels de tela, com tamanho fixo, e não no mundo: de longe a sala encolhe mas
 * a placa continua legível. As cores seguem o tema Modernist: claro para a frase de bastidor,
 * escuro para a atividade real, vermelho (o acento) só para quem está com a palavra na reunião.
 */
import type { AgenteResumo } from '../contrato';
import type { Boneco, Simulacao, TipoBalao } from './simulacao';
import { estiloAtivo } from '../arteEstilo';

export const TINTA = '#201e1d';
export const FUNDO = '#f3f2f2';
export const SUPERFICIE = '#eae9e9';
export const ACENTO = '#ec3013';
// no estilo pixel (piloto) os rótulos da cena usam a mesma fonte pixel do painel
export const FONTE = estiloAtivo() === 'pixel' ? '"Pixelify Sans", Archivo, Arial, sans-serif' : 'Archivo, "Helvetica Neue", Arial, sans-serif';

export interface Balao { texto: string; tipo: TipoBalao }

function cortar(t: string, max: number): string {
  const limpo = t.replace(/\s+/g, ' ').trim();
  return limpo.length > max ? limpo.slice(0, max - 1).trimEnd() + '…' : limpo;
}

/** qual balão este boneco mostra agora (ou nenhum). A ordem é a prioridade. */
export function balaoDe(sim: Simulacao, b: Boneco, a: AgenteResumo | null, falando: boolean): Balao | null {
  const fala = sim.falas.get(b.chave);
  if (fala) return { texto: cortar(fala.texto, 46), tipo: 'vermelho' };
  if (falando) return { texto: 'com a palavra', tipo: 'vermelho' };
  if (!a) return null;
  if (sim.digitando.has(b.chave) || a.estado === 'conversando') return { texto: '', tipo: 'digitando' };
  const sub = sim.subagentes.get(b.chave);
  if (sub) return { texto: cortar(sub.texto, 40), tipo: 'escuro' };
  const m = b.missoes[0];
  if (m?.balao) return { texto: cortar(m.balao, 34), tipo: m.tipoBalao };
  if (a.estado === 'trabalhando' && a.atividade) return { texto: cortar(a.atividade, 30), tipo: 'escuro' };
  if (b.frase) return { texto: cortar(b.frase.texto, 34), tipo: 'claro' };
  return null;
}

const larguras = new Map<string, number>();
function medir(ctx: CanvasRenderingContext2D, fonte: string, texto: string): number {
  const k = fonte + '|' + texto;
  let w = larguras.get(k);
  if (w === undefined) {
    ctx.font = fonte; w = ctx.measureText(texto).width;
    // a fonte Archivo pode chegar depois do primeiro quadro: não guarda medida antes disso
    if (larguras.size > 4000) larguras.clear();
    if (typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded') larguras.set(k, w);
  }
  return w;
}

/** balão com a ponta em (x, y). `t` em segundos anima os três pontinhos. */
export function desenharBalao(ctx: CanvasRenderingContext2D, x: number, y: number, balao: Balao, t: number): void {
  const fonte = '600 11px ' + FONTE;
  const digitando = balao.tipo === 'digitando';
  const w = Math.round((digitando ? 22 : medir(ctx, fonte, balao.texto)) + 14);
  const h = 20;
  const bx = Math.round(x - w / 2); const by = Math.round(y - h - 6);
  const fundo = balao.tipo === 'claro' || digitando ? FUNDO : balao.tipo === 'vermelho' ? ACENTO : TINTA;
  const tinta = balao.tipo === 'claro' || digitando ? TINTA : '#ffffff';
  const borda = balao.tipo === 'vermelho' ? ACENTO : TINTA;
  ctx.fillStyle = borda;
  ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
  ctx.beginPath(); ctx.moveTo(x - 6, by + h + 1); ctx.lineTo(x + 6, by + h + 1); ctx.lineTo(x, by + h + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = fundo;
  ctx.fillRect(bx, by, w, h);
  ctx.beginPath(); ctx.moveTo(x - 3.5, by + h - 0.5); ctx.lineTo(x + 3.5, by + h - 0.5); ctx.lineTo(x, by + h + 4.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = tinta;
  if (digitando) {
    for (let i = 0; i < 3; i++) {
      const sobe = Math.max(0, Math.sin(t * 6 - i * 0.9)) * 3;
      ctx.fillRect(bx + 8 + i * 8, by + 9 - sobe, 4, 4);
    }
    return;
  }
  ctx.font = fonte; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(balao.texto, bx + 7, by + h / 2 + 0.5);
}

export interface Retangulo { x: number; y: number; w: number; h: number }

/**
 * Placa do setor, centrada em x com a base em y. Devolve o retângulo ocupado (a cena usa para não
 * empilhar placas quando o zoom está longe).
 */
export function medirPlaca(ctx: CanvasRenderingContext2D, x: number, y: number, titulo: string, sub: string | null, pequena: boolean): Retangulo {
  const f1 = (pequena ? '800 10px ' : '800 12px ') + FONTE; const f2 = '600 10px ' + FONTE;
  const w = Math.round(Math.max(medir(ctx, f1, titulo), sub ? medir(ctx, f2, sub) : 0) + (pequena ? 14 : 20));
  const h = (pequena ? 18 : 22) + (sub ? 14 : 0);
  return { x: Math.round(x - w / 2), y: Math.round(y - h), w, h };
}

export function desenharPlaca(ctx: CanvasRenderingContext2D, r: Retangulo, titulo: string, sub: string | null, cor: string, selecionada: boolean, pequena: boolean): void {
  ctx.fillStyle = selecionada ? ACENTO : TINTA;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  // a tarja da cor do setor é a única cor da placa: identifica sem brigar com o acento
  ctx.fillStyle = cor;
  ctx.fillRect(r.x, r.y, 4, r.h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = (pequena ? '800 10px ' : '800 12px ') + FONTE;
  const alt = pequena ? 18 : 22;
  ctx.fillText(titulo, r.x + (pequena ? 9 : 12), r.y + alt / 2 + 0.5);
  if (sub) {
    ctx.font = '600 10px ' + FONTE;
    ctx.fillStyle = selecionada ? '#ffffff' : '#c9c6c4';
    ctx.fillText(sub, r.x + 12, r.y + alt + 5);
  }
}

/** nome do agente debaixo do boneco (só de perto). */
export function desenharNome(ctx: CanvasRenderingContext2D, x: number, y: number, nome: string): void {
  const fonte = '600 10px ' + FONTE;
  const w = Math.round(medir(ctx, fonte, nome) + 8);
  ctx.fillStyle = 'rgba(243,242,242,0.9)';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y + 3), w, 14);
  ctx.fillStyle = TINTA; ctx.font = fonte; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(nome, Math.round(x), Math.round(y + 10.5));
}

/** "Faltam 51 dias 03:12:08 para 2027". Vem do relógio do aparelho: é contagem, não dado do servidor. */
export function contagemFimDoAno(agora: Date): string {
  const virada = new Date(agora.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
  let s = Math.max(0, Math.floor((virada.getTime() - agora.getTime()) / 1000));
  const dias = Math.floor(s / 86400); s -= dias * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const dd = (n: number) => String(n).padStart(2, '0');
  return 'Faltam ' + dias + (dias === 1 ? ' dia ' : ' dias ') + dd(h) + ':' + dd(m) + ':' + dd(s) + ' para ' + virada.getFullYear();
}
