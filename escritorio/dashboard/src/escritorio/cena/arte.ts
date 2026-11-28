/**
 * Cena · carga e cache das imagens.
 *
 * Por que níveis reduzidos: a sala tem 1100 px e, com o quarteirão inteiro na tela, é desenhada com
 * 150. Reamostrar 1100 para 150 em cada quadro, 30 salas por quadro, derruba os 60 quadros por
 * segundo e ainda serrilha. Cada imagem é reduzida UMA vez (metade e um quarto) e o desenho escolhe
 * o menor nível que ainda cobre os pixels pedidos.
 *
 * A carga é preguiçosa (só o que entra na tela) e limitada a poucas ao mesmo tempo, para o
 * escritório aparecer rápido no celular. Enquanto não chega, quem chama desenha o procedural.
 */

interface Nivel { w: number; h: number; fonte: CanvasImageSource }
/** grade = fator inteiro da pixel art (cada pixel nativo vira grade x grade); 0 = arte comum. */
export interface Imagem { w: number; h: number; niveis: Nivel[]; grade: number }

// peças em pixel art (piloto): src -> fator inteiro da ampliação
const gradePixel = new Map<string, number>();
/** Marca uma peça como pixel art: ampliada sem suavizar, para o pixel continuar quadrado. */
export function marcarPixel(src: string, grade: number): void { gradePixel.set(src, Math.max(1, Math.round(grade))); }

type Estado = { tipo: 'fila' } | { tipo: 'carregando' } | { tipo: 'pronta'; imagem: Imagem } | { tipo: 'falhou' };

const cache = new Map<string, Estado>();
const fila: string[] = [];
let ativas = 0;
const SIMULTANEAS = 6;

function reduzir(fonte: CanvasImageSource, w: number, h: number): Nivel | null {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fonte, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, fonte: c };
}

function pronta(src: string, fonte: CanvasImageSource, w: number, h: number): void {
  const niveis: Nivel[] = [{ w, h, fonte }];
  // cada nível sai do anterior (metade de cada vez dá redução limpa, sem serrilhado)
  let atual: Nivel = niveis[0];
  for (let i = 0; i < 2 && atual.w > 96; i++) {
    const menor = reduzir(atual.fonte, atual.w / 2, atual.h / 2);
    if (!menor) break;
    niveis.push(menor); atual = menor;
  }
  cache.set(src, { tipo: 'pronta', imagem: { w, h, niveis, grade: gradePixel.get(src) ?? 0 } });
}

/** caminho antigo, para navegador sem createImageBitmap. */
function carregarPorTag(src: string): Promise<void> {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => { pronta(src, img, img.naturalWidth, img.naturalHeight); ok(); };
    img.onerror = () => falha(new Error('imagem'));
    img.src = src;
  });
}

/** fetch + createImageBitmap: a decodificação sai da linha principal e a cena não engasga enquanto a arte chega. */
async function carregar(src: string): Promise<void> {
  if (typeof createImageBitmap !== 'function') return carregarPorTag(src);
  const r = await fetch(src);
  if (!r.ok) throw new Error('http ' + r.status);
  const bitmap = await createImageBitmap(await r.blob());
  pronta(src, bitmap, bitmap.width, bitmap.height);
}

function iniciarProxima(): void {
  while (ativas < SIMULTANEAS && fila.length) {
    const src = fila.shift() as string;
    ativas++;
    cache.set(src, { tipo: 'carregando' });
    carregar(src)
      // falhou (arte ainda não gerada, rede): fica no procedural, sem derrubar a cena
      .catch(() => { cache.set(src, { tipo: 'falhou' }); })
      .finally(() => { ativas--; iniciarProxima(); });
  }
}

/** Devolve a imagem se já estiver pronta. Senão agenda a carga e devolve null (desenhe o procedural). */
export function pegarImagem(src: string | null | undefined): Imagem | null {
  if (!src) return null;
  const e = cache.get(src);
  if (!e) { cache.set(src, { tipo: 'fila' }); fila.push(src); iniciarProxima(); return null; }
  return e.tipo === 'pronta' ? e.imagem : null;
}

/** Desenha a imagem no retângulo pedido usando o nível adequado. `pixels` = largura real em pixels do aparelho. */
export function desenharImagem(ctx: CanvasRenderingContext2D, im: Imagem, x: number, y: number, w: number, h: number, pixels: number): void {
  // pixel art: enquanto cada pixel nativo ocupa pelo menos um pixel do aparelho, desenha a peça cheia
  // sem suavizar (o quadrado fica nítido). Menor que isso, cai nos níveis reduzidos com suavização,
  // que não cintilam quando o quarteirão inteiro está na tela.
  if (im.grade && pixels >= im.w / im.grade) {
    const antes = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im.niveis[0].fonte, x, y, w, h);
    ctx.imageSmoothingEnabled = antes;
    return;
  }
  let nivel = im.niveis[0];
  for (let i = im.niveis.length - 1; i >= 0; i--) {
    if (im.niveis[i].w >= pixels) { nivel = im.niveis[i]; break; }
  }
  ctx.drawImage(nivel.fonte, x, y, w, h);
}

/** quantas imagens ainda estão a caminho (a bancada de teste mostra). */
export function pendentes(): number { return fila.length + ativas; }
