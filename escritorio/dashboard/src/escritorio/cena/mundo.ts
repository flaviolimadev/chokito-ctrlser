/**
 * Cena · o MUNDO: onde cada sala fica e como um ponto do chão vira ponto de desenho.
 *
 * Puro (sem canvas, sem DOM). Duas ideias sustentam o arquivo:
 *
 * 1. O quarteirão é uma grade de LOTES com corredor entre eles. A posição de um setor é decidida
 *    uma vez e guardada por chave: setor novo pega o próximo lote livre e NINGUÉM que já existia
 *    muda de lugar (senão a empresa inteira "pula" quando o RH cria um setor).
 *
 * 2. Projeção isométrica 2:1 (X = x - y, Y = (x + y) / 2). Dentro de uma sala o ponto (u, v) é
 *    convertido pelos cantos medidos na ARTE, e não pelo losango ideal, porque cada diorama saiu
 *    com uma perspectiva ligeiramente diferente e o boneco precisa pisar no chão desenhado.
 */
import type { ArteSala, ManifestoArte, Setor } from '../contrato';

/** lado de um lote comum, em unidades de mundo (o piso vira um losango de 2 x LOTE de largura). */
export const LOTE = 200;
/** largura do corredor. Larga o bastante para a parede da sala da frente não cobrir o piso de trás. */
export const CORREDOR = 140;
export const PASSO = LOTE + CORREDOR;
/** altura de um boneco no mundo quando a sala não muda a escala (uma sala m). */
export const ALTURA_BONECO = 80;

export interface Ponto { x: number; y: number }

export interface Lote {
  chave: string;
  setor: Setor;
  cx: number; cy: number;
  /** 1 = um lote, 2 = bloco de 2 por 2 (salas g). */
  vao: 1 | 2;
  /** retângulo do LOTE no mundo. */
  x0: number; y0: number; lado: number;
  /** retângulo do PISO (pode ser menor que o lote e fica centralizado). */
  px0: number; py0: number; piso: number;
  /** multiplicador do tamanho do boneco dentro desta sala (a arte do auditório é mais miúda). */
  gente: number;
  /** instante (ms do relógio da cena) em que o lote nasceu, para a animação de setor novo. */
  nasceu: number;
}

export interface Mundo {
  lotes: Map<string, Lote>;
  /** lotes ordenados de trás para a frente (ordem de pintura). */
  ordem: Lote[];
  /** caixa do mundo já projetada (para o encaixar da câmera). */
  caixa: { x0: number; y0: number; x1: number; y1: number };
  versao: number;
}

export function criarMundo(): Mundo {
  return { lotes: new Map(), ordem: [], caixa: { x0: -400, y0: -200, x1: 400, y1: 200 }, versao: 0 };
}

/** chão do mundo para o plano de desenho (antes da câmera). */
export function projetar(x: number, y: number): Ponto {
  return { x: x - y, y: (x + y) / 2 };
}
/** inversa exata de `projetar`. */
export function desprojetar(X: number, Y: number): Ponto {
  return { x: Y + X / 2, y: Y - X / 2 };
}
/** distância no chão do mundo entre dois pontos do plano de desenho (velocidade constante de verdade). */
export function distanciaNoChao(a: Ponto, b: Ponto): number {
  const dX = b.x - a.x; const dY = b.y - a.y;
  return Math.hypot(dY + dX / 2, dY - dX / 2);
}

/** salas que ficam no miolo do quarteirão, na ordem em que disputam o centro. */
const CENTRAIS: Record<string, number> = { auditorio: 0, convivencia: 2, dono: 3 };

/** quanto do lote o piso ocupa, e o tamanho relativo do boneco, por tamanho de sala. */
function medidas(setor: Setor): { fator: number; gente: number } {
  // por que o g não enche o bloco 2x2: a parede cresceria junto e cobriria a sala de trás
  if (setor.especial === 'auditorio') return { fator: 0.7, gente: 0.66 };
  // a Convivência foi desenhada com móveis grandes: sala menor e gente maior casam a escala
  if (setor.especial === 'convivencia') return { fator: 0.54, gente: 1.2 };
  // nas salas g a arte tem os mesmos móveis das salas m, só que ampliados: a gente cresce junto
  if (setor.tamanho === 'g') return { fator: 0.66, gente: 1.32 };
  if (setor.tamanho === 'p') return { fator: 0.88, gente: 0.94 };
  return { fator: 1, gente: 1 };
}

function chaveCelula(cx: number, cy: number): string { return cx + ',' + cy; }

/** candidatos de lote do centro para fora (anéis quadrados), sempre na mesma ordem. */
function candidatos(vao: number, raio: number): { cx: number; cy: number; d: number }[] {
  const lista: { cx: number; cy: number; d: number }[] = [];
  for (let cy = -raio; cy <= raio; cy++) {
    for (let cx = -raio; cx <= raio; cx++) {
      // distância do CENTRO do bloco ao centro do mundo (o canto comum das 4 células do meio)
      const mx = cx + vao / 2; const my = cy + vao / 2;
      lista.push({ cx, cy, d: Math.max(Math.abs(mx), Math.abs(my)) * 10 + (Math.abs(mx) + Math.abs(my)) * 0.1 });
    }
  }
  return lista.sort((a, b) => a.d - b.d || a.cy - b.cy || a.cx - b.cx);
}

function montarLote(setor: Setor, cx: number, cy: number, vao: 1 | 2, nasceu: number): Lote {
  const lado = vao * LOTE + (vao - 1) * CORREDOR;
  const { fator, gente } = medidas(setor);
  const piso = lado * fator;
  const x0 = cx * PASSO; const y0 = cy * PASSO;
  return { chave: setor.chave, setor, cx, cy, vao, x0, y0, lado, px0: x0 + (lado - piso) / 2, py0: y0 + (lado - piso) / 2, piso, gente, nasceu };
}

/**
 * Atualiza o mundo com a lista de setores do servidor. Quem já tinha lote fica onde está.
 * Devolve as chaves que acabaram de entrar (a cena anima a chegada).
 */
export function atualizarMundo(mundo: Mundo, setores: Setor[], agora: number): string[] {
  const ativos = setores.filter((s) => s.ativo !== false);
  const vivos = new Set(ativos.map((s) => s.chave));
  let mudou = false;
  for (const chave of [...mundo.lotes.keys()]) {
    if (!vivos.has(chave)) { mundo.lotes.delete(chave); mudou = true; }
  }
  const ocupadas = new Set<string>();
  for (const l of mundo.lotes.values()) {
    for (let a = 0; a < l.vao; a++) for (let b = 0; b < l.vao; b++) ocupadas.add(chaveCelula(l.cx + a, l.cy + b));
  }
  const primeiraVez = mundo.lotes.size === 0;
  // as centrais disputam o miolo antes; depois os blocos grandes (senão sobram só buracos de um
  // lote e o bloco 2 por 2 vai parar longe); o resto segue a ordem do banco
  const prioridade = (s: Setor): number => (s.especial && s.especial in CENTRAIS ? CENTRAIS[s.especial] : s.tamanho === 'g' ? 50 : 99);
  const fila = ativos.filter((s) => !mundo.lotes.has(s.chave)).sort((a, b) => prioridade(a) - prioridade(b) || a.ordem - b.ordem);
  const novos: string[] = [];
  for (const setor of fila) {
    const vao: 1 | 2 = setor.tamanho === 'g' ? 2 : 1;
    let achou: { cx: number; cy: number } | null = null;
    for (let raio = 3; raio <= 14 && !achou; raio += 2) {
      for (const c of candidatos(vao, raio)) {
        let livre = true;
        for (let a = 0; a < vao && livre; a++) for (let b = 0; b < vao; b++) if (ocupadas.has(chaveCelula(c.cx + a, c.cy + b))) { livre = false; break; }
        if (livre) { achou = c; break; }
      }
    }
    if (!achou) continue;
    for (let a = 0; a < vao; a++) for (let b = 0; b < vao; b++) ocupadas.add(chaveCelula(achou.cx + a, achou.cy + b));
    mundo.lotes.set(setor.chave, montarLote(setor, achou.cx, achou.cy, vao, primeiraVez ? -1e9 : agora));
    if (!primeiraVez) novos.push(setor.chave);
    mudou = true;
  }
  // o setor pode ter mudado de nome, cor ou arte sem mudar de lugar
  for (const setor of ativos) { const l = mundo.lotes.get(setor.chave); if (l) l.setor = setor; }
  if (mudou) {
    mundo.ordem = [...mundo.lotes.values()].sort((a, b) => (a.x0 + a.y0 + a.lado) - (b.x0 + b.y0 + b.lado));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const l of mundo.ordem) {
      const m = CORREDOR;
      for (const p of [projetar(l.x0 - m, l.y0 - m), projetar(l.x0 + l.lado + m, l.y0 - m), projetar(l.x0 - m, l.y0 + l.lado + m), projetar(l.x0 + l.lado + m, l.y0 + l.lado + m)]) {
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
      }
    }
    if (mundo.ordem.length) mundo.caixa = { x0, y0: y0 - 130, x1, y1 };
    mundo.versao++;
  }
  return novos;
}

/** a arte que vale para o lote agora (a Convivência troca conforme o tema). */
export function arteDoLote(lote: Lote, arte: ManifestoArte, tema: string): ArteSala | null {
  const s = lote.setor;
  if (s.especial === 'convivencia' && tema && tema !== 'sem-tema') {
    const t = arte.salas['convivencia-' + tema];
    if (t) return t;
  }
  return (s.arte && arte.salas[s.arte]) || null;
}

export interface Encaixe { x: number; y: number; w: number; h: number; escala: number }

/** onde a imagem da sala é desenhada no plano: mesma largura do piso e centro do piso casado. */
export function encaixeDaArte(lote: Lote, a: ArteSala): Encaixe {
  const escala = (2 * lote.piso) / Math.max(1, (a.direita.x - a.esquerda.x) * a.w);
  const centro = projetar(lote.px0 + lote.piso / 2, lote.py0 + lote.piso / 2);
  const ax = ((a.esquerda.x + a.direita.x) / 2) * a.w; const ay = ((a.esquerda.y + a.direita.y) / 2) * a.h;
  return { x: centro.x - ax * escala, y: centro.y - ay * escala, w: a.w * escala, h: a.h * escala, escala };
}

/** ponto (u, v) do piso da sala no plano de desenho. u = 1 e v = 1 é o canto da frente. */
export function pontoNaSala(lote: Lote, a: ArteSala | null, u: number, v: number): Ponto {
  if (!a) return projetar(lote.px0 + u * lote.piso, lote.py0 + v * lote.piso);
  const e = encaixeDaArte(lote, a);
  const fx = a.esquerda.x + a.direita.x - a.frente.x; const fy = a.esquerda.y + a.direita.y - a.frente.y;
  const nx = fx + u * (a.direita.x - fx) + v * (a.esquerda.x - fx);
  const ny = fy + u * (a.direita.y - fy) + v * (a.esquerda.y - fy);
  return { x: e.x + nx * e.w, y: e.y + ny * e.h };
}

/** os quatro cantos do piso no plano (fundo, direita, frente, esquerda), para contorno e piso procedural. */
export function cantosDoPiso(lote: Lote, a: ArteSala | null): [Ponto, Ponto, Ponto, Ponto] {
  return [pontoNaSala(lote, a, 0, 0), pontoNaSala(lote, a, 1, 0), pontoNaSala(lote, a, 1, 1), pontoNaSala(lote, a, 0, 1)];
}

/** caixa da sala no plano (arte inteira, ou o piso quando não há arte). Usada no corte e no clique. */
export function caixaDoLote(lote: Lote, a: ArteSala | null): { x: number; y: number; w: number; h: number } {
  if (a) { const e = encaixeDaArte(lote, a); return { x: e.x, y: e.y, w: e.w, h: e.h }; }
  const c = cantosDoPiso(lote, null);
  return { x: c[3].x, y: c[0].y, w: c[1].x - c[3].x, h: c[2].y - c[0].y };
}

/** o ponto do plano está dentro do losango do piso? (clique na sala). */
export function dentroDoPiso(lote: Lote, a: ArteSala | null, p: Ponto): boolean {
  const [f, d, , e] = cantosDoPiso(lote, a);
  // resolve p = f + u (d - f) + v (e - f)
  const ax = d.x - f.x, ay = d.y - f.y, bx = e.x - f.x, by = e.y - f.y;
  const det = ax * by - ay * bx; if (Math.abs(det) < 1e-6) return false;
  const qx = p.x - f.x, qy = p.y - f.y;
  const u = (qx * by - qy * bx) / det; const v = (ax * qy - ay * qx) / det;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}

/**
 * Postos dentro da sala, do mais central para a borda, sempre na mesma sequência. Ficam no terço
 * da frente do piso (o resto está mobiliado na arte). O índice 0 é do líder.
 */
export function posto(indice: number, lote: Lote): { u: number; v: number } {
  // t = (u - v) / 2 é o eixo lateral na tela. O boneco tem largura fixa: sala maior cabe mais gente.
  const passo = (ALTURA_BONECO * lote.gente * 0.42) / (2 * lote.piso);
  // fileiras alternadas com meio passo de deslocamento, para o rosto de trás aparecer entre os da frente
  const fileiras: [number, boolean][] = [[0.74, false], [0.82, true], [0.66, true], [0.9, false]];
  let resta = indice;
  for (let volta = 0; volta < 6; volta++) {
    for (const [d0, meio] of fileiras) {
      const d = d0 - volta * 0.035;
      const meia = Math.max(0, 0.95 - d);
      const cabem = meio ? 2 * Math.floor(meia / passo + 0.5) : 2 * Math.floor(meia / passo) + 1;
      if (resta < cabem) {
        // do centro para fora, alternando os lados
        const lado = resta % 2 === 1 ? 1 : -1;
        const t = meio ? (Math.floor(resta / 2) + 0.5) * passo * (resta % 2 === 0 ? 1 : -1) : Math.ceil(resta / 2) * passo * lado;
        return { u: d + t, v: d - t };
      }
      resta -= cabem;
    }
  }
  return { u: 0.8, v: 0.8 };
}

/** roda de conversa (Convivência): n pessoas em círculo no terço da frente. */
export function lugarNaRoda(i: number, n: number): { u: number; v: number } {
  const raio = Math.min(0.21, 0.08 + n * 0.014);
  const ang = (i / Math.max(1, n)) * Math.PI * 2 + 0.4;
  return { u: 0.72 + Math.cos(ang) * raio, v: 0.72 + Math.sin(ang) * raio };
}

/** visitantes ficam junto à borda da frente, do lado da porta. */
export function lugarDeVisita(i: number): { u: number; v: number } {
  return { u: 0.93, v: 0.3 + (i % 5) * 0.13 };
}

/**
 * Lugar na plateia do Auditório. Fileiras paralelas ao palco: na projeção, linha horizontal da
 * tela é u + v constante, e a posição dentro da fileira é u menos v. As fileiras começam logo
 * à frente do palco (onde estão as poltronas da arte) e vão até a borda da frente, ficando mais
 * largas para trás, como numa sala de verdade. Com 126 convocados dá umas 9 fileiras de 14.
 */
export function lugarNaPlateia(i: number, total: number): { u: number; v: number } {
  const n = Math.max(1, total);
  const porFileira = Math.max(4, Math.min(16, Math.ceil(Math.sqrt(n) * 1.3)));
  const fileiras = Math.ceil(n / porFileira);
  const fileira = Math.floor(i / porFileira);
  const naFileira = i % porFileira;
  // quantos sentam nesta fileira (a última pode ter menos): centraliza quem sobrou
  const ocupantes = fileira === fileiras - 1 ? n - fileira * porFileira : porFileira;
  const s = fileiras === 1 ? 1.0 : 0.62 + (0.9 * fileira) / (fileiras - 1);
  const meiaLargura = 0.32 + 0.14 * (fileiras === 1 ? 0.5 : fileira / (fileiras - 1));
  const d = ocupantes === 1 ? 0 : -meiaLargura + (2 * meiaLargura * naFileira) / (ocupantes - 1);
  return { u: (s + d) / 2, v: (s - d) / 2 };
}

/** pontos fixos do Auditório: o palco fica no canto do fundo da arte (por isso u e v negativos). */
export const PULPITO = { u: 0.05, v: -0.115 };
export const PULPITO_DONO = { u: -0.115, v: 0.05 };
