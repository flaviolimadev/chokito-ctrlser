/**
 * Cena · o desenho do CHÃO e de cada SALA, em pixels de tela.
 *
 * A sala com arte é uma imagem só. A sala sem arte (carregando, ou setor recém criado pelo RH que
 * ainda não ganhou diorama) é um piso procedural com duas paredes baixas na cor do setor: o
 * escritório continua inteiro e legível enquanto a arte não existe.
 */
import type { ArteSala } from '../contrato';
import { desenharImagem, pegarImagem } from './arte';
import { ACENTO, SUPERFICIE, TINTA } from './baloes';
import { paraTela, type Camera } from './camera';
import { CORREDOR, caixaDoLote, cantosDoPiso, projetar, type Lote, type Mundo, type Ponto } from './mundo';

export interface LoteNoQuadro {
  lote: Lote;
  arte: ArteSala | null;
  /** cantos do piso na tela: fundo, direita, frente, esquerda. */
  cantos: [Ponto, Ponto, Ponto, Ponto];
  /** caixa da sala na tela (arte inteira ou piso com parede procedural). */
  caixa: { x: number; y: number; w: number; h: number };
  /** altura da parede do fundo na tela (o que pode cobrir um boneco no corredor de trás). */
  parede: number;
  visivel: boolean;
  /** 0 a 1: a sala nova sobe e aparece. */
  nascendo: number;
}

export function prepararLotes(mundo: Mundo, arteDe: (l: Lote) => ArteSala | null, cam: Camera, vw: number, vh: number, agora: number): LoteNoQuadro[] {
  const lista: LoteNoQuadro[] = [];
  for (const lote of mundo.ordem) {
    const arte = arteDe(lote);
    const c = cantosDoPiso(lote, arte);
    const cantos = c.map((p) => paraTela(cam, vw, vh, p)) as [Ponto, Ponto, Ponto, Ponto];
    const bruta = caixaDoLote(lote, arte);
    const a = paraTela(cam, vw, vh, { x: bruta.x, y: bruta.y });
    let caixa = { x: a.x, y: a.y, w: bruta.w * cam.zoom, h: bruta.h * cam.zoom };
    let parede = cantos[0].y - caixa.y;
    if (!arte) { parede = lote.piso * 0.2 * cam.zoom; caixa = { x: caixa.x, y: caixa.y - parede, w: caixa.w, h: caixa.h + parede }; }
    const visivel = caixa.x < vw + 40 && caixa.x + caixa.w > -40 && caixa.y < vh + 40 && caixa.y + caixa.h > -60;
    const nascendo = Math.max(0, Math.min(1, (agora - lote.nasceu) / 900));
    lista.push({ lote, arte, cantos, caixa, parede, visivel, nascendo });
  }
  return lista;
}

function losango(ctx: CanvasRenderingContext2D, p: Ponto[]): void {
  ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath();
}

/**
 * O quarteirão: uma laje que abraça os lotes (a união das calçadas de cada um), e não um losango
 * único. Assim não sobra um canto vazio enorme quando os setores não fecham um quadrado, e a laje
 * cresce sozinha quando o RH cria um setor.
 */
export function desenharChao(ctx: CanvasRenderingContext2D, mundo: Mundo, cam: Camera, vw: number, vh: number): void {
  if (!mundo.ordem.length) return;
  const quina = (x: number, y: number): Ponto => paraTela(cam, vw, vh, projetar(x, y));
  const esp = 16 * cam.zoom;      // espessura da laje: dá peso de maquete
  const calcada = CORREDOR * 0.78; // maior que meio corredor: as calçadas vizinhas se fundem
  const passada = (margem: number, desce: number, cor: string): void => {
    ctx.fillStyle = cor;
    ctx.beginPath();
    for (const l of mundo.ordem) {
      const p = [quina(l.x0 - margem, l.y0 - margem), quina(l.x0 + l.lado + margem, l.y0 - margem), quina(l.x0 + l.lado + margem, l.y0 + l.lado + margem), quina(l.x0 - margem, l.y0 + l.lado + margem)];
      if (p[1].x < -4 || p[3].x > vw + 4 || p[2].y + desce < -4 || p[0].y > vh + 4) continue;
      ctx.moveTo(p[0].x, p[0].y);
      // a face da frente desce reta: é a lateral da laje
      ctx.lineTo(p[1].x, p[1].y); ctx.lineTo(p[1].x, p[1].y + desce); ctx.lineTo(p[2].x, p[2].y + desce); ctx.lineTo(p[3].x, p[3].y + desce); ctx.lineTo(p[3].x, p[3].y);
      ctx.closePath();
    }
    ctx.fill();
  };
  const fio = 2 / cam.zoom;       // régua de 2 px na tela, seja qual for o zoom
  passada(calcada + fio, esp + 2, TINTA);
  passada(calcada, esp, '#c4c1bf');
  passada(calcada, 0, '#dedcdb');
  passada(0, 0, SUPERFICIE);
}

function escurecer(cor: string, f: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(cor.trim());
  if (!m) return cor;
  const n = parseInt(m[1], 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return 'rgb(' + c((n >> 16) & 255) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
}

export function desenharSala(ctx: CanvasRenderingContext2D, q: LoteNoQuadro, dpr: number, selecionada: boolean): void {
  const { cantos, caixa } = q;
  const sobe = (1 - q.nascendo) * 26;
  const nascendo = q.nascendo < 1;
  if (nascendo) { ctx.save(); ctx.globalAlpha = q.nascendo; ctx.translate(0, sobe); }
  const im = q.arte ? pegarImagem(q.arte.src) : null;
  if (im) {
    desenharImagem(ctx, im, caixa.x, caixa.y, caixa.w, caixa.h, caixa.w * dpr);
  } else {
    const cor = q.lote.setor.cor || '#9a9a9a';
    const [f, d, fr, e] = cantos; const h = q.parede;
    const cima = (p: Ponto): Ponto => ({ x: p.x, y: p.y - h });
    ctx.lineWidth = 2; ctx.strokeStyle = TINTA; ctx.lineJoin = 'miter';
    ctx.fillStyle = escurecer(cor, 0.92); losango(ctx, [f, d, fr, e]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = escurecer(cor, 0.62); losango(ctx, [e, f, cima(f), cima(e)]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = escurecer(cor, 0.76); losango(ctx, [f, d, cima(d), cima(f)]); ctx.fill(); ctx.stroke();
  }
  if (selecionada) {
    ctx.strokeStyle = ACENTO; ctx.lineWidth = 3;
    losango(ctx, [cantos[0], cantos[1], cantos[2], cantos[3]]); ctx.stroke();
  }
  if (nascendo) ctx.restore();
}

/** silhueta da sala (piso mais paredes) contém o ponto da tela? */
export function pontoNaSilhueta(q: LoteNoQuadro, sx: number, sy: number): boolean {
  const [f, d, fr, e] = q.cantos; const h = q.parede;
  const pol: Ponto[] = [e, fr, d, { x: d.x, y: d.y - h }, { x: f.x, y: f.y - h }, { x: e.x, y: e.y - h }];
  let dentro = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const a = pol[i], b = pol[j];
    if ((a.y > sy) !== (b.y > sy) && sx < ((b.x - a.x) * (sy - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

/** altura (na tela) da base da parede do fundo na coluna x, ou null se x está fora da sala. */
export function baseDaParede(q: LoteNoQuadro, sx: number, folga: number): number | null {
  const [f, d, , e] = q.cantos;
  if (sx < e.x - folga || sx > d.x + folga) return null;
  if (sx <= f.x) { const k = Math.max(0, (sx - e.x) / Math.max(1, f.x - e.x)); return e.y + (f.y - e.y) * k; }
  const k = Math.min(1, (sx - f.x) / Math.max(1, d.x - f.x));
  return f.y + (d.y - f.y) * k;
}
