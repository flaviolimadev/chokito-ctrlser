/**
 * Cena · o desenho de UM boneco, em pixels de tela.
 *
 * O boneco é a imagem de corpo inteiro ancorada pelo pé. Enquanto a imagem não chega (ou quando o
 * agente foi criado pelo RH e ainda não tem arte) entra o boneco procedural com a cor do setor e
 * as iniciais: a cena nunca mostra buraco nem erro.
 */
import type { ArteSprite } from '../contrato';
import { desenharImagem, type Imagem } from './arte';
import { FONTE, TINTA, type Retangulo } from './baloes';

export interface Pose {
  /** pé do boneco na tela. */
  x: number; y: number;
  /** altura do boneco em pixels de tela. */
  alt: number;
  virado: boolean; andando: boolean; fase: number;
  /** segundos, para a respiração. */
  t: number;
}

export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}

export function desenharSombra(ctx: CanvasRenderingContext2D, x: number, y: number, alt: number): void {
  ctx.fillStyle = 'rgba(32,30,29,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y, alt * 0.17, alt * 0.075, 0, 0, Math.PI * 2); ctx.fill();
}

/** Desenha o boneco e devolve o retângulo que ele ocupa (teste de clique). */
export function desenharBoneco(ctx: CanvasRenderingContext2D, im: Imagem | null, spr: ArteSprite | null, pose: Pose, cor: string, sigla: string, dpr: number): Retangulo {
  const { x, alt } = pose;
  // passo saltitante: sobe duas vezes por ciclo; parado, respira esticando um fio de altura
  const pulo = pose.andando ? Math.abs(Math.sin(pose.fase)) * alt * 0.05 : 0;
  // pixel art não estica: a respiração de 1% faria o pixel tremer
  const respira = pose.andando || im?.grade ? 1 : 1 + Math.sin(pose.t * 2.1 + pose.fase) * 0.012;
  const y = pose.y - pulo;
  desenharSombra(ctx, x, pose.y, alt * (pose.andando ? 1 - pulo / alt : 1));

  if (im && spr) {
    const h = alt * respira; const w = alt * (spr.w / spr.h);
    const px = spr.pe.x * w; const py = spr.pe.y * h;
    if (pose.virado || pose.andando) {
      ctx.save();
      ctx.translate(x, y);
      // balanço leve do corpo acompanha o passo
      if (pose.andando) ctx.rotate(Math.sin(pose.fase) * 0.035);
      if (pose.virado) ctx.scale(-1, 1);
      desenharImagem(ctx, im, -px, -py, w, h, w * dpr);
      ctx.restore();
    } else {
      desenharImagem(ctx, im, x - px, y - py, w, h, w * dpr);
    }
    return { x: x - Math.max(px, w - px), y: y - py, w: Math.max(px, w - px) * 2, h };
  }

  // procedural: corpo na cor do setor, cabeça e iniciais
  const w = alt * 0.3; const corpo = alt * 0.62 * respira; const cabeca = alt * 0.15;
  ctx.fillStyle = TINTA;
  ctx.fillRect(x - w * 0.32, y - alt * 0.2, w * 0.26, alt * 0.2);
  ctx.fillRect(x + w * 0.06, y - alt * 0.2, w * 0.26, alt * 0.2);
  ctx.fillStyle = cor;
  ctx.fillRect(x - w / 2, y - alt * 0.18 - corpo * 0.75, w, corpo * 0.75);
  ctx.strokeStyle = TINTA; ctx.lineWidth = Math.max(1, alt * 0.012);
  ctx.strokeRect(x - w / 2, y - alt * 0.18 - corpo * 0.75, w, corpo * 0.75);
  const cy = y - alt * 0.18 - corpo * 0.75 - cabeca * 0.95;
  ctx.fillStyle = '#e8c9a8';
  ctx.beginPath(); ctx.arc(x, cy, cabeca, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (alt > 34) {
    ctx.fillStyle = '#ffffff'; ctx.font = '800 ' + Math.round(alt * 0.13) + 'px ' + FONTE;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sigla, x, y - alt * 0.18 - corpo * 0.4);
  }
  return { x: x - w / 2, y: cy - cabeca, w, h: y - (cy - cabeca) };
}

/** o losango verde girando sobre o selecionado, estilo The Sims. */
export function desenharLosango(ctx: CanvasRenderingContext2D, x: number, yCabeca: number, t: number, tamanho: number): void {
  const giro = Math.cos(t * 2.6);
  const meia = Math.max(1.2, Math.abs(giro) * tamanho * 0.62);
  const cy = yCabeca - tamanho * 1.6 + Math.sin(t * 2) * 2;
  const topo = cy - tamanho; const base = cy + tamanho;
  // duas faces com tons diferentes: é o que dá a sensação de volume ao girar
  ctx.fillStyle = giro > 0 ? '#2ecc5b' : '#27b24f';
  ctx.beginPath(); ctx.moveTo(x, topo); ctx.lineTo(x - meia, cy); ctx.lineTo(x, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = giro > 0 ? '#1f9d43' : '#35e06a';
  ctx.beginPath(); ctx.moveTo(x, topo); ctx.lineTo(x + meia, cy); ctx.lineTo(x, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.moveTo(x, topo); ctx.lineTo(x - meia, cy); ctx.lineTo(x, cy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0f6b2b'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, topo); ctx.lineTo(x + meia, cy); ctx.lineTo(x, base); ctx.lineTo(x - meia, cy); ctx.closePath(); ctx.stroke();
}
