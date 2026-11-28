/**
 * Cena · a CÂMERA. Pura: só números.
 *
 * A câmera olha para um ponto do plano de desenho (x, y) com um zoom. Todo movimento comandado
 * (focar setor, seguir agente, encaixar) vira um ALVO que a câmera persegue com suavização, e todo
 * gesto do usuário (arrastar, roda, pinça) cancela o alvo: a mão de quem usa sempre ganha.
 */
import type { Ponto } from './mundo';

export const ZOOM_MIN = 0.05; // 0,05 e nao 0,12: no celular de 390px o quarteirao inteiro precisa caber
export const ZOOM_MAX = 2.5;
/** abaixo disto somem nomes e balões claros (ficam as placas e os balões escuros). */
export const ZOOM_DETALHE = 0.42;
/** a partir daqui o nome do agente aparece debaixo do boneco. */
export const ZOOM_NOMES = 0.75;

export interface Camera {
  x: number; y: number; zoom: number;
  alvo: { x: number; y: number; zoom: number } | null;
  /** chave do agente seguido (a cena atualiza o alvo a cada quadro). */
  seguindo: string | null;
}

export function criarCamera(): Camera { return { x: 0, y: 0, zoom: 0.4, alvo: null, seguindo: null }; }

export function limitarZoom(z: number): number { return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z)); }

export function paraTela(cam: Camera, vw: number, vh: number, p: Ponto): Ponto {
  return { x: (p.x - cam.x) * cam.zoom + vw / 2, y: (p.y - cam.y) * cam.zoom + vh / 2 };
}
export function paraPlano(cam: Camera, vw: number, vh: number, sx: number, sy: number): Ponto {
  return { x: (sx - vw / 2) / cam.zoom + cam.x, y: (sy - vh / 2) / cam.zoom + cam.y };
}

export function arrastar(cam: Camera, dx: number, dy: number): void {
  cam.x -= dx / cam.zoom; cam.y -= dy / cam.zoom;
  cam.alvo = null; cam.seguindo = null;
}

/** zoom mantendo fixo o ponto da tela debaixo do cursor (ou do meio da pinça). */
export function zoomNoPonto(cam: Camera, vw: number, vh: number, sx: number, sy: number, fator: number): void {
  const antes = paraPlano(cam, vw, vh, sx, sy);
  cam.zoom = limitarZoom(cam.zoom * fator);
  const depois = paraPlano(cam, vw, vh, sx, sy);
  cam.x += antes.x - depois.x; cam.y += antes.y - depois.y;
  // quem está seguindo um agente continua seguindo, só muda a distância
  if (cam.alvo) cam.alvo = cam.seguindo ? { ...cam.alvo, zoom: cam.zoom } : null;
}

/** aponta a câmera para uma caixa do plano, com folga. `imediato` pula a animação (primeiro quadro). */
export function enquadrar(cam: Camera, caixa: { x0: number; y0: number; x1: number; y1: number }, vw: number, vh: number, margem: number, imediato = false, zoomMaximo = ZOOM_MAX): void {
  const w = Math.max(1, caixa.x1 - caixa.x0); const h = Math.max(1, caixa.y1 - caixa.y0);
  const zoom = Math.min(zoomMaximo, limitarZoom(Math.min((vw - margem * 2) / w, (vh - margem * 2) / h)));
  const alvo = { x: (caixa.x0 + caixa.x1) / 2, y: (caixa.y0 + caixa.y1) / 2, zoom };
  cam.seguindo = null;
  if (imediato) { cam.x = alvo.x; cam.y = alvo.y; cam.zoom = alvo.zoom; cam.alvo = null; } else cam.alvo = alvo;
}

export function seguir(cam: Camera, chave: string): void {
  cam.seguindo = chave;
  cam.alvo = { x: cam.x, y: cam.y, zoom: Math.max(cam.zoom, 0.8) };
}

/** avança a suavização. Devolve true enquanto a câmera ainda está em movimento. */
export function avancarCamera(cam: Camera, dt: number): boolean {
  if (!cam.alvo) return false;
  // suavização exponencial: independe da taxa de quadros
  const k = 1 - Math.exp(-dt * 6);
  cam.x += (cam.alvo.x - cam.x) * k; cam.y += (cam.alvo.y - cam.y) * k;
  cam.zoom += (cam.alvo.zoom - cam.zoom) * k;
  const perto = Math.abs(cam.alvo.x - cam.x) * cam.zoom < 0.5 && Math.abs(cam.alvo.y - cam.y) * cam.zoom < 0.5 && Math.abs(cam.alvo.zoom - cam.zoom) < 0.002;
  if (perto && !cam.seguindo) { cam.x = cam.alvo.x; cam.y = cam.alvo.y; cam.zoom = cam.alvo.zoom; cam.alvo = null; }
  return true;
}
