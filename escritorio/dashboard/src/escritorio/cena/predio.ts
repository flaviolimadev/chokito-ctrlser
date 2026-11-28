/**
 * Cena · o PRÉDIO: o andar inteiro onde as salas ficam.
 *
 * Por que existe (pedido do dono em 11/nov): sem isto cada sala era um diorama solto numa laje
 * clara e o escritório parecia uma vitrine de peças separadas, "como se não desse para trafegar
 * entre elas". Agora as salas ficam DENTRO de um andar só:
 *
 * - piso contínuo com ladrilho (o corredor é chão do prédio, não vazio);
 * - passadeiras no eixo de cada corredor, ligando a frente de todas as salas;
 * - paredes externas no fundo com janelas (o prédio em corte, no mesmo estilo dos dioramas);
 * - a laje na frente com a ENTRADA;
 * - sombra sob cada sala, que assenta o diorama no piso em vez de deixá-lo flutuando;
 * - plantas e bancos nos corredores e nas áreas livres (o que o RH ainda não ocupou vira estar).
 *
 * Tudo é medido pelo mundo (lotes e corredores), então o prédio cresce sozinho quando o RH cria
 * um setor. Puro desenho: nenhum estado próprio além do cache dos adereços por versão do mundo.
 */
import { paraTela, type Camera } from './camera';
import { CORREDOR, PASSO, projetar, type Lote, type Mundo, type Ponto } from './mundo';
import type { LoteNoQuadro } from './salas';

const ALTURA_PAREDE = 74;
const PISO = '#ebe4d8';
const PISO_LINHA = 'rgba(120, 96, 70, 0.10)';
const PASSADEIRA = '#d9c9ad';
const PASSADEIRA_BORDA = '#c3ae8a';
const PAREDE_ESQ = '#e6dac4';
const PAREDE_DIR = '#f1e8d7';
const RODAPE = '#8c6a4c';
const TOPO = '#a57a52';
const VIDRO = '#bfe0f0';
const VIDRO_BRILHO = 'rgba(255,255,255,0.55)';
const MOLDURA = '#7d5d42';
const LAJE_LADO = '#bdb3a4';
const LAJE_FRENTE = '#a99f90';
const TINTA = '#201e1d';

export interface Limites { x0: number; y0: number; x1: number; y1: number }

/** o retângulo do andar no mundo: todos os lotes mais um corredor inteiro em volta. */
export function limitesDoPredio(mundo: Mundo): Limites | null {
  if (!mundo.ordem.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of mundo.ordem) {
    x0 = Math.min(x0, l.x0); y0 = Math.min(y0, l.y0);
    x1 = Math.max(x1, l.x0 + l.lado); y1 = Math.max(y1, l.y0 + l.lado);
  }
  return { x0: x0 - CORREDOR, y0: y0 - CORREDOR, x1: x1 + CORREDOR, y1: y1 + CORREDOR };
}

function caminho(ctx: CanvasRenderingContext2D, p: Ponto[]): void {
  ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath();
}

/** faixa no chão entre (xa,ya) e (xb,yb) do mundo, com meia largura `m`, alinhada a um dos eixos. */
function faixa(tela: (x: number, y: number) => Ponto, xa: number, ya: number, xb: number, yb: number, m: number): Ponto[] {
  if (xa === xb) return [tela(xa - m, ya), tela(xa + m, ya), tela(xb + m, yb), tela(xb - m, yb)];
  return [tela(xa, ya - m), tela(xb, yb - m), tela(xb, yb + m), tela(xa, ya + m)];
}

/**
 * Desenha o andar. Vem antes de tudo (salas e gente ficam por cima). `lotes` já projetados, para a
 * sombra de cada sala sair exatamente sob o piso que a arte desenha.
 */
export function desenharPredio(ctx: CanvasRenderingContext2D, mundo: Mundo, lotes: LoteNoQuadro[], cam: Camera, vw: number, vh: number): void {
  const L = limitesDoPredio(mundo);
  if (!L) return;
  const plano = (x: number, y: number): Ponto => projetar(x, y);
  const tela = (x: number, y: number): Ponto => paraTela(cam, vw, vh, plano(x, y));
  const subir = (p: Ponto, h: number): Ponto => ({ x: p.x, y: p.y - h * cam.zoom });
  const fundo = tela(L.x0, L.y0), dir = tela(L.x1, L.y0), frente = tela(L.x1, L.y1), esq = tela(L.x0, L.y1);
  const esp = 18 * cam.zoom;

  // laje: as duas faces da frente descem (peso de maquete, igual aos dioramas)
  ctx.lineJoin = 'miter';
  ctx.fillStyle = LAJE_LADO; caminho(ctx, [esq, frente, { x: frente.x, y: frente.y + esp }, { x: esq.x, y: esq.y + esp }]); ctx.fill();
  ctx.fillStyle = LAJE_FRENTE; caminho(ctx, [frente, dir, { x: dir.x, y: dir.y + esp }, { x: frente.x, y: frente.y + esp }]); ctx.fill();

  // piso
  ctx.fillStyle = PISO; caminho(ctx, [fundo, dir, frente, esq]); ctx.fill();

  // ladrilho: só quando o ladrilho tem tamanho de ladrilho na tela (de longe vira ruído)
  const lad = PASSO / 4;
  if (lad * cam.zoom > 9) {
    ctx.save(); caminho(ctx, [fundo, dir, frente, esq]); ctx.clip();
    ctx.strokeStyle = PISO_LINHA; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = Math.ceil(L.x0 / lad) * lad; x < L.x1; x += lad) { const a = tela(x, L.y0), b = tela(x, L.y1); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    for (let y = Math.ceil(L.y0 / lad) * lad; y < L.y1; y += lad) { const a = tela(L.x0, y), b = tela(L.x1, y); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke(); ctx.restore();
  }

  // passadeiras no eixo dos corredores: ligam a frente de todas as salas, de ponta a ponta
  const cxMin = Math.round((L.x0 + CORREDOR) / PASSO), cxMax = Math.round((L.x1 - CORREDOR - (PASSO - CORREDOR)) / PASSO);
  const cyMin = Math.round((L.y0 + CORREDOR) / PASSO), cyMax = Math.round((L.y1 - CORREDOR - (PASSO - CORREDOR)) / PASSO);
  const m = CORREDOR * 0.2;
  const ini = L.x0 + CORREDOR * 0.5, fimX = L.x1 - CORREDOR * 0.5;
  const iniY = L.y0 + CORREDOR * 0.5, fimY = L.y1 - CORREDOR * 0.5;
  ctx.fillStyle = PASSADEIRA; ctx.strokeStyle = PASSADEIRA_BORDA; ctx.lineWidth = Math.max(1, 2 * cam.zoom);
  for (let i = cxMin; i <= cxMax + 1; i++) {
    const x = i * PASSO - CORREDOR / 2;
    caminho(ctx, faixa(tela, x, iniY, x, fimY, m)); ctx.fill(); ctx.stroke();
  }
  for (let j = cyMin; j <= cyMax + 1; j++) {
    const y = j * PASSO - CORREDOR / 2;
    caminho(ctx, faixa(tela, ini, y, fimX, y, m)); ctx.fill(); ctx.stroke();
  }

  // sombra sob cada sala: o diorama "senta" no piso
  ctx.fillStyle = 'rgba(60, 40, 20, 0.16)';
  for (const q of lotes) {
    if (!q.visivel) continue;
    const [f, d, fr, e] = q.cantos; const o = 7 * cam.zoom;
    caminho(ctx, [{ x: f.x, y: f.y + o }, { x: d.x + o, y: d.y + o }, { x: fr.x, y: fr.y + o * 1.6 }, { x: e.x - o, y: e.y + o }]); ctx.fill();
  }

  // paredes externas do fundo (o prédio em corte): esquerda vai do fundo à esquerda, direita do fundo à direita
  const H = ALTURA_PAREDE;
  ctx.lineWidth = Math.max(1, 1.5 * cam.zoom);
  ctx.fillStyle = PAREDE_ESQ; caminho(ctx, [esq, fundo, subir(fundo, H), subir(esq, H)]); ctx.fill();
  ctx.fillStyle = PAREDE_DIR; caminho(ctx, [fundo, dir, subir(dir, H), subir(fundo, H)]); ctx.fill();
  // rodapé
  const r = 7;
  ctx.fillStyle = RODAPE;
  caminho(ctx, [esq, fundo, subir(fundo, r), subir(esq, r)]); ctx.fill();
  caminho(ctx, [fundo, dir, subir(dir, r), subir(fundo, r)]); ctx.fill();
  // janelas: uma por trecho de corredor e de sala, sempre inteiras
  const janela = (a: Ponto, b: Ponto): void => {
    const z0 = H * 0.3, z1 = H * 0.86;
    const q = [subir(a, z0), subir(b, z0), subir(b, z1), subir(a, z1)];
    ctx.fillStyle = MOLDURA; caminho(ctx, q); ctx.fill();
    const enc = (p: Ponto, k: Ponto, f: number): Ponto => ({ x: p.x + (k.x - p.x) * f, y: p.y + (k.y - p.y) * f });
    const v = [enc(q[0], q[2], 0.07), enc(q[1], q[3], 0.07), enc(q[2], q[0], 0.07), enc(q[3], q[1], 0.07)];
    ctx.fillStyle = VIDRO; caminho(ctx, v); ctx.fill();
    ctx.fillStyle = VIDRO_BRILHO; caminho(ctx, [v[0], enc(v[0], v[1], 0.35), enc(v[3], v[2], 0.12), v[3]]); ctx.fill();
    // travessa do meio
    ctx.strokeStyle = MOLDURA; ctx.beginPath(); const ma = enc(v[0], v[1], 0.5), mb = enc(v[3], v[2], 0.5); ctx.moveTo(ma.x, ma.y); ctx.lineTo(mb.x, mb.y); ctx.stroke();
  };
  const passoJanela = PASSO / 2;
  for (let x = L.x0 + passoJanela * 0.25; x + passoJanela * 0.5 <= L.x1; x += passoJanela) janela(tela(x, L.y0), tela(x + passoJanela * 0.5, L.y0));
  for (let y = L.y0 + passoJanela * 0.25; y + passoJanela * 0.5 <= L.y1; y += passoJanela) janela(tela(L.x0, y + passoJanela * 0.5), tela(L.x0, y));
  // topo das paredes (a espessura em madeira) e o fio de contorno
  const t = 8;
  const fundoIn = tela(L.x0 + t, L.y0 + t), dirIn = tela(L.x1, L.y0 + t), esqIn = tela(L.x0 + t, L.y1);
  ctx.fillStyle = TOPO;
  caminho(ctx, [subir(esq, H), subir(fundo, H), subir(dir, H), subir(dirIn, H), subir(fundoIn, H), subir(esqIn, H)]); ctx.fill();
  ctx.strokeStyle = TINTA; ctx.lineWidth = Math.max(1, 1.2 * cam.zoom);
  caminho(ctx, [subir(esq, H), subir(fundo, H), subir(dir, H), dir, frente, esq]); ctx.stroke();

  // entrada: tapete com o letreiro no meio da borda da frente direita
  const meioY = Math.round(((L.y0 + L.y1) / 2) / PASSO) * PASSO - CORREDOR / 2;
  const tapete = [tela(L.x1 - CORREDOR * 0.55, meioY - CORREDOR * 0.34), tela(L.x1, meioY - CORREDOR * 0.34), tela(L.x1, meioY + CORREDOR * 0.34), tela(L.x1 - CORREDOR * 0.55, meioY + CORREDOR * 0.34)];
  ctx.fillStyle = '#7d2a1d'; caminho(ctx, tapete); ctx.fill();
  if (cam.zoom > 0.22) {
    const c = tela(L.x1 - CORREDOR * 0.27, meioY);
    ctx.save(); ctx.translate(c.x, c.y); ctx.transform(1, -0.5, 1, 0.5, 0, 0);
    ctx.fillStyle = '#f4ead8'; ctx.font = `800 ${Math.max(6, 15 * cam.zoom)}px Archivo, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ENTRADA', 0, 0); ctx.restore();
  }
}

/* ─────────────── adereços: plantas e bancos nos corredores e nas áreas livres ─────────────── */

export interface Adereco { chave: string; tipo: string; x: number; y: number; alt: number }

let cache: { versao: number; lista: Adereco[] } | null = null;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

function dentroDeLote(mundo: Mundo, x: number, y: number, folga: number): boolean {
  for (const l of mundo.lotes.values()) if (x > l.x0 - folga && x < l.x0 + l.lado + folga && y > l.y0 - folga && y < l.y0 + l.lado + folga) return true;
  return false;
}

/**
 * Onde ficam as plantas e os bancos. Planta na quina lateral de uma sala, num cruzamento de
 * corredor (fora do eixo, que é por onde a gente anda). Célula da grade sem sala vira uma ilha de
 * estar com canteiro, bancos e árvore; a mais central ganha a fonte. Posição estável por versão.
 */
export function aderecosDoPredio(mundo: Mundo): Adereco[] {
  if (cache && cache.versao === mundo.versao) return cache.lista;
  const L = limitesDoPredio(mundo);
  const lista: Adereco[] = [];
  if (L) {
    const iMin = Math.round((L.x0 + CORREDOR) / PASSO), iMax = Math.round((L.x1 - CORREDOR) / PASSO);
    const jMin = Math.round((L.y0 + CORREDOR) / PASSO), jMax = Math.round((L.y1 - CORREDOR) / PASSO);
    // plantas nas quinas da frente das salas
    for (let i = iMin; i <= iMax; i++) {
      for (let j = jMin; j <= jMax; j++) {
        // quina LATERAL de uma sala (a da frente cobriria quem trabalha na sala; a do fundo fica
        // atrás da parede): alterna entre a quina esquerda de uma e a direita da vizinha
        const lado = hash(`l${i},${j}`) < 0.5;
        const x = lado ? i * PASSO - 16 : i * PASSO - CORREDOR + 16;
        const y = lado ? j * PASSO - CORREDOR + 16 : j * PASSO - 16;
        if (x <= L.x0 + 10 || y <= L.y0 + 10 || x >= L.x1 - 10 || y >= L.y1 - 10) continue;
        if (dentroDeLote(mundo, x, y, -4)) continue;
        const h = hash(`${i},${j}`);
        if (h < 0.55) lista.push({ chave: `p${i},${j}`, tipo: h < 0.3 ? 'arvore' : 'arvore-2', x, y, alt: h < 0.3 ? 104 : 122 });
      }
    }
    // células vazias: ilhas de estar
    const vazias: { cx: number; cy: number; d: number }[] = [];
    const mx = (L.x0 + L.x1) / 2, my = (L.y0 + L.y1) / 2;
    for (let cx = iMin; cx < iMax; cx++) {
      for (let cy = jMin; cy < jMax; cy++) {
        const x0 = cx * PASSO, y0 = cy * PASSO;
        if (x0 < L.x0 + CORREDOR - 1 || y0 < L.y0 + CORREDOR - 1 || x0 + PASSO - CORREDOR > L.x1 - CORREDOR + 1 || y0 + PASSO - CORREDOR > L.y1 - CORREDOR + 1) continue;
        if (dentroDeLote(mundo, x0 + 100, y0 + 100, 0)) continue;
        vazias.push({ cx, cy, d: Math.hypot(x0 + 100 - mx, y0 + 100 - my) });
      }
    }
    vazias.sort((a, b) => a.d - b.d);
    vazias.forEach((c, n) => {
      const x0 = c.cx * PASSO, y0 = c.cy * PASSO, k = `c${c.cx},${c.cy}`;
      if (n === 0) {
        lista.push({ chave: k + 'f', tipo: 'fonte', x: x0 + 100, y: y0 + 100, alt: 96 });
        lista.push({ chave: k + 'b1', tipo: 'banco', x: x0 + 100, y: y0 + 168, alt: 40 });
        lista.push({ chave: k + 'b2', tipo: 'banco', x: x0 + 168, y: y0 + 100, alt: 40 });
        return;
      }
      lista.push({ chave: k + 'c', tipo: 'canteiro', x: x0 + 100, y: y0 + 100, alt: 44 });
      lista.push({ chave: k + 'a', tipo: hash(k) < 0.5 ? 'arvore' : 'arvore-2', x: x0 + 52, y: y0 + 52, alt: 118 });
      lista.push({ chave: k + 'b', tipo: 'banco', x: x0 + 150, y: y0 + 160, alt: 40 });
    });
  }
  cache = { versao: mundo.versao, lista };
  return lista;
}

/** o lote cujo retângulo contém o ponto do mundo (para saber atrás de que parede o adereço está). */
export function loteEm(mundo: Mundo, x: number, y: number): Lote | null {
  for (const l of mundo.lotes.values()) if (x >= l.x0 && x <= l.x0 + l.lado && y >= l.y0 && y <= l.y0 + l.lado) return l;
  return null;
}
