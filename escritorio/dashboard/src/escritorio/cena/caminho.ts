/**
 * Cena · o CAMINHO entre duas salas, sempre pelo corredor.
 *
 * Por que um grafo de cruzamentos e não uma linha reta: o boneco que atravessa uma sala em linha
 * reta "entra na parede". Aqui ele sai pela frente da sala (uma das duas bordas abertas do piso),
 * anda pelo eixo do corredor e entra pela frente da sala de destino. Os blocos 2 por 2 fecham o
 * cruzamento que fica no miolo deles.
 */
import type { ArteSala } from '../contrato';
import { CORREDOR, PASSO, desprojetar, pontoNaSala, projetar, type Lote, type Mundo, type Ponto } from './mundo';

/** um trecho do caminho: ponto no plano de desenho, sala em que o boneco está ao chegar e escala. */
export interface Trecho { x: number; y: number; sala: string | null; escala: number }

interface Grafo { versao: number; iMin: number; jMin: number; nI: number; nJ: number; fechado: Uint8Array }

let grafo: Grafo | null = null;

function montarGrafo(mundo: Mundo): Grafo {
  let iMin = Infinity, jMin = Infinity, iMax = -Infinity, jMax = -Infinity;
  for (const l of mundo.lotes.values()) {
    iMin = Math.min(iMin, l.cx); jMin = Math.min(jMin, l.cy);
    iMax = Math.max(iMax, l.cx + l.vao); jMax = Math.max(jMax, l.cy + l.vao);
  }
  if (!isFinite(iMin)) { iMin = 0; jMin = 0; iMax = 1; jMax = 1; }
  const nI = iMax - iMin + 1; const nJ = jMax - jMin + 1;
  const fechado = new Uint8Array(nI * nJ);
  for (const l of mundo.lotes.values()) {
    // o cruzamento no miolo de um bloco 2 por 2 está debaixo da sala
    if (l.vao === 2) fechado[(l.cy + 1 - jMin) * nI + (l.cx + 1 - iMin)] = 1;
  }
  return { versao: mundo.versao, iMin, jMin, nI, nJ, fechado };
}

function noDoMundo(g: Grafo, k: number): Ponto {
  const i = (k % g.nI) + g.iMin; const j = Math.floor(k / g.nI) + g.jMin;
  return { x: i * PASSO - CORREDOR / 2, y: j * PASSO - CORREDOR / 2 };
}
function indice(g: Grafo, i: number, j: number): number {
  const a = i - g.iMin; const b = j - g.jMin;
  if (a < 0 || b < 0 || a >= g.nI || b >= g.nJ) return -1;
  const k = b * g.nI + a;
  return g.fechado[k] ? -1 : k;
}

interface Porta { dentro: { u: number; v: number }; fora: Ponto; nos: { k: number; custo: number }[] }

/** as duas portas de uma sala (as duas bordas da frente do piso) e os cruzamentos vizinhos de cada uma. */
function portas(g: Grafo, l: Lote): Porta[] {
  const fim = l.vao; const meio = l.lado / 2;
  const lista: Porta[] = [];
  const nosDe = (fixoI: boolean): { k: number; custo: number }[] => {
    const r: { k: number; custo: number }[] = [];
    const cands = fim === 1 ? [0, 1] : [1];
    for (const c of cands) {
      const k = fixoI ? indice(g, l.cx + fim, l.cy + c) : indice(g, l.cx + c, l.cy + fim);
      if (k >= 0) r.push({ k, custo: fim === 1 ? PASSO / 2 : 0 });
    }
    return r;
  };
  lista.push({ dentro: { u: 1, v: 0.5 }, fora: { x: l.x0 + l.lado + CORREDOR / 2, y: l.y0 + meio }, nos: nosDe(true) });
  lista.push({ dentro: { u: 0.5, v: 1 }, fora: { x: l.x0 + meio, y: l.y0 + l.lado + CORREDOR / 2 }, nos: nosDe(false) });
  return lista;
}

/** menor caminho entre conjuntos de cruzamentos. Grafo pequeno: Dijkstra de varredura simples basta. */
function menorCaminho(g: Grafo, inicios: { k: number; custo: number }[], fins: Map<number, number>): { nos: number[]; fim: number } | null {
  const n = g.nI * g.nJ;
  const dist = new Float64Array(n).fill(Infinity); const ant = new Int32Array(n).fill(-1); const visto = new Uint8Array(n);
  for (const s of inicios) if (s.custo < dist[s.k]) dist[s.k] = s.custo;
  let melhor = -1; let melhorCusto = Infinity;
  for (;;) {
    let u = -1; let du = Infinity;
    for (let k = 0; k < n; k++) if (!visto[k] && dist[k] < du) { du = dist[k]; u = k; }
    if (u < 0 || du >= melhorCusto) break;
    visto[u] = 1;
    const f = fins.get(u);
    if (f !== undefined && du + f < melhorCusto) { melhorCusto = du + f; melhor = u; }
    const i = (u % g.nI) + g.iMin; const j = Math.floor(u / g.nI) + g.jMin;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const w = indice(g, i + di, j + dj);
      if (w >= 0 && du + PASSO < dist[w]) { dist[w] = du + PASSO; ant[w] = u; }
    }
  }
  if (melhor < 0) return null;
  const nos: number[] = [];
  for (let k = melhor; k >= 0; k = ant[k]) nos.unshift(k);
  return { nos, fim: melhor };
}

export interface Origem { p: Ponto; sala: string | null }
export interface Destino { sala: string; u: number; v: number; via?: { u: number; v: number }[] }

/**
 * Calcula os trechos de `origem` até `destino`. Nunca devolve lista vazia quando o destino existe:
 * sem rota pelo corredor (mundo de uma sala só, por exemplo) o boneco vai em linha reta.
 */
export function rota(mundo: Mundo, arteDe: (l: Lote) => ArteSala | null, origem: Origem, destino: Destino, desvio: Ponto = { x: 0, y: 0 }): Trecho[] {
  const alvo = mundo.lotes.get(destino.sala);
  if (!alvo) return [];
  if (!grafo || grafo.versao !== mundo.versao) grafo = montarGrafo(mundo);
  const g = grafo;
  const arteAlvo = arteDe(alvo);
  const dentro = (l: Lote, a: ArteSala | null, u: number, v: number): Trecho => {
    const p = pontoNaSala(l, a, u, v);
    return { x: p.x, y: p.y, sala: l.chave, escala: l.gente };
  };
  // cada boneco anda numa faixa própria do corredor (desvio fixo), senão a empresa vira fila indiana
  const rua = (m: Ponto): Trecho => { const p = projetar(m.x + desvio.x, m.y + desvio.y); return { x: p.x, y: p.y, sala: null, escala: 1 }; };
  const chegada: Trecho[] = [...(destino.via ?? []).map((q) => dentro(alvo, arteAlvo, q.u, q.v)), dentro(alvo, arteAlvo, destino.u, destino.v)];
  if (origem.sala === destino.sala) return chegada;

  const partida = origem.sala ? mundo.lotes.get(origem.sala) ?? null : null;
  const portasFim = portas(g, alvo);
  const fins = new Map<number, number>(); const portaDoFim = new Map<number, Porta>();
  for (const p of portasFim) for (const n of p.nos) if (!fins.has(n.k) || n.custo < (fins.get(n.k) as number)) { fins.set(n.k, n.custo); portaDoFim.set(n.k, p); }

  const inicios: { k: number; custo: number }[] = []; const portaDoInicio = new Map<number, Porta>();
  if (partida) {
    for (const p of portas(g, partida)) for (const n of p.nos) { inicios.push(n); if (!portaDoInicio.has(n.k)) portaDoInicio.set(n.k, p); }
  } else {
    // no meio da rua: entra no grafo pelo cruzamento mais perto
    const m = desprojetar(origem.p.x, origem.p.y);
    let melhor = -1; let d = Infinity;
    for (let k = 0; k < g.nI * g.nJ; k++) {
      if (g.fechado[k]) continue;
      const q = noDoMundo(g, k); const dd = Math.abs(q.x - m.x) + Math.abs(q.y - m.y);
      if (dd < d) { d = dd; melhor = k; }
    }
    if (melhor >= 0) inicios.push({ k: melhor, custo: d });
  }
  const achado = inicios.length && fins.size ? menorCaminho(g, inicios, fins) : null;
  if (!achado) return chegada;

  const trechos: Trecho[] = [];
  if (partida) {
    const p = portaDoInicio.get(achado.nos[0]);
    if (p) { trechos.push(dentro(partida, arteDe(partida), p.dentro.u, p.dentro.v)); trechos.push(rua(p.fora)); }
  }
  for (const k of achado.nos) trechos.push(rua(noDoMundo(g, k)));
  const pf = portaDoFim.get(achado.fim);
  if (pf) { trechos.push(rua(pf.fora)); trechos.push(dentro(alvo, arteAlvo, pf.dentro.u, pf.dentro.v)); }
  return enxugar(trechos).concat(chegada);
}

/** tira pontos repetidos e cotovelos de volta (ir ao cruzamento e retornar pelo mesmo corredor). */
function enxugar(t: Trecho[]): Trecho[] {
  const r: Trecho[] = [];
  for (const p of t) {
    const u = r[r.length - 1];
    if (u && Math.abs(u.x - p.x) < 0.5 && Math.abs(u.y - p.y) < 0.5) continue;
    r.push(p);
  }
  return r;
}
