/**
 * Cena · a SIMULAÇÃO: onde cada boneco está e para onde vai.
 *
 * Regra de ouro: quem decide o destino é o FATO vindo do servidor (estado do agente, reunião,
 * roda de convivência) e os eventos reais. A cena só encena. O único teatro livre é o passeio
 * raro até a Copa e a frase de bastidor, e só para quem está de fato livre.
 *
 * O boneco nunca teleporta: mudou o destino, traça rota a partir de onde está e anda em
 * velocidade constante medida no chão do mundo.
 */
import type { AgenteResumo, ArteSala, Especial, EstadoEscritorio } from '../contrato';
import { rota, type Destino, type Trecho } from './caminho';
import { CORREDOR, PULPITO, PULPITO_DONO, distanciaNoChao, lugarDeVisita, lugarNaPlateia, lugarNaRoda, pontoNaSala, posto, type Lote, type Mundo } from './mundo';

export const CHAVE_DONO = '@dono';
/** unidades de mundo por segundo (um lote tem 200). */
const VELOCIDADE = 150;

export type TipoBalao = 'claro' | 'escuro' | 'vermelho' | 'digitando';

export interface Missao {
  sala: string;
  /** quanto tempo fica lá depois de chegar (ms). */
  ficar: number;
  balao: string | null;
  tipoBalao: TipoBalao;
  chegou: number | null;
}

export interface Boneco {
  chave: string;
  dono: boolean;
  x: number; y: number; escala: number;
  sala: string | null;
  trechos: Trecho[];
  /** parado dentro de uma sala: guarda (u, v) para acompanhar a arte se ela trocar (tema). */
  parado: { sala: string; u: number; v: number } | null;
  destino: string;
  virado: boolean;
  andando: boolean;
  fase: number;
  missoes: Missao[];
  /** frase de bastidor em exibição. */
  frase: { texto: string; ate: number } | null;
  proximaFrase: number;
  proximoPasseio: number;
  nasceu: number;
  /** faixa do corredor em que este boneco anda (desvio fixo no chão do mundo). */
  faixa: { x: number; y: number };
}

export interface Simulacao {
  bonecos: Map<string, Boneco>;
  /** sala → agente → índice do posto (estável enquanto o agente existir). */
  postos: Map<string, Map<string, number>>;
  falas: Map<string, { texto: string; ate: number }>;
  digitando: Map<string, number>;
  subagentes: Map<string, { texto: string; ate: number }>;
  iniciada: boolean;
}

export function criarSimulacao(): Simulacao {
  return { bonecos: new Map(), postos: new Map(), falas: new Map(), digitando: new Map(), subagentes: new Map(), iniciada: false };
}

export function loteEspecial(mundo: Mundo, especial: Especial): Lote | null {
  for (const l of mundo.lotes.values()) if (l.setor.especial === especial) return l;
  return null;
}

function semente(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

function indiceDoPosto(sim: Simulacao, sala: string, chave: string, lider: boolean): number {
  let mapa = sim.postos.get(sala);
  if (!mapa) { mapa = new Map(); sim.postos.set(sala, mapa); }
  const ja = mapa.get(chave);
  if (ja !== undefined) return ja;
  const usados = new Set(mapa.values());
  // o 0 é o centro da sala: fica reservado para o líder (ou o dono, na sala dele)
  let i = lider && !usados.has(0) ? 0 : 1;
  while (usados.has(i)) i++;
  mapa.set(chave, i);
  return i;
}

/** para onde este boneco deve ir AGORA, pelo fato real. */
function destinoDe(sim: Simulacao, mundo: Mundo, estado: EstadoEscritorio, b: Boneco, a: AgenteResumo | null): Destino | null {
  const r = estado.reuniao && estado.reuniao.status !== 'concluida' ? estado.reuniao : null;
  const salaReuniao = r ? loteEspecial(mundo, r.tipo === 'sala-dono' ? 'dono' : 'auditorio') : null;

  if (b.dono) {
    if (r && salaReuniao && r.tipo === 'auditorio') {
      return { sala: salaReuniao.chave, ...PULPITO_DONO, via: b.sala === salaReuniao.chave ? [] : [{ u: 0.1, v: 0.93 }, { u: 0.06, v: 0.2 }] };
    }
    const casa = loteEspecial(mundo, 'dono');
    return casa ? { sala: casa.chave, ...posto(0, casa) } : null;
  }
  if (!a) return null;

  const convocado = r ? r.participantes.includes(a.chave) || a.estado === 'reuniao' : a.estado === 'reuniao';
  const salao = salaReuniao ?? (convocado ? loteEspecial(mundo, 'auditorio') : null);
  if (convocado && salao) {
    const falando = r?.falando_chave === a.chave;
    if (falando && salao.setor.especial === 'auditorio') {
      return { sala: salao.chave, ...PULPITO, via: [{ u: 0.93, v: 0.1 }, { u: 0.2, v: 0.06 }] };
    }
    if (falando) return { sala: salao.chave, u: 0.6, v: 0.6 };
    // no Auditório a plateia senta em fileiras diante do palco; na sala do dono fica no terço
    // da frente (o posto 0 é do dono)
    const i = indiceDoPosto(sim, '@reuniao:' + salao.chave, a.chave, false);
    if (salao.setor.especial === 'auditorio') {
      return { sala: salao.chave, ...lugarNaPlateia(i, r?.participantes.length ?? 1) };
    }
    return { sala: salao.chave, ...posto(i, salao) };
  }

  const roda = estado.convivencia.participantes;
  const naRoda = roda.indexOf(a.chave);
  if (naRoda >= 0 || a.estado === 'convivencia') {
    const l = loteEspecial(mundo, 'convivencia');
    if (l) return { sala: l.chave, ...lugarNaRoda(Math.max(0, naRoda), Math.max(roda.length, 3)) };
  }

  const m = b.missoes[0];
  if (m && mundo.lotes.has(m.sala)) return { sala: m.sala, ...lugarDeVisita(Math.floor(semente(b.chave) * 5)) };

  const casa = mundo.lotes.get(a.setor_chave);
  if (!casa) return null;
  return { sala: casa.chave, ...posto(indiceDoPosto(sim, casa.chave, a.chave, a.lider), casa) };
}

function novoBoneco(chave: string, dono: boolean, agora: number): Boneco {
  const s = semente(chave);
  return {
    chave, dono, x: 0, y: 0, escala: 1, sala: null, trechos: [], parado: null, destino: '', virado: s > 0.5, andando: false, fase: s * 6,
    missoes: [], frase: null, proximaFrase: agora + 3000 + s * 30000, proximoPasseio: agora + 6000 + s * 80000, nasceu: agora,
    faixa: { x: (semente(chave + 'x') - 0.5) * CORREDOR * 0.5, y: (semente(chave + 'y') - 0.5) * CORREDOR * 0.5 },
  };
}

/** cria e remove bonecos conforme o elenco do servidor. Quem chega depois do começo nasce no RH. */
export function sincronizar(sim: Simulacao, mundo: Mundo, estado: EstadoEscritorio, arteDe: (l: Lote) => ArteSala | null, agora: number): void {
  const vivos = new Set<string>([CHAVE_DONO]);
  const colocar = (b: Boneco, a: AgenteResumo | null): boolean => {
    const rh = sim.iniciada && !b.dono ? loteEspecial(mundo, 'rh') : null;
    const d = rh ? { sala: rh.chave, ...lugarDeVisita(1) } : destinoDe(sim, mundo, estado, b, a);
    const l = d ? mundo.lotes.get(d.sala) : null;
    if (!d || !l) return false;
    const p = pontoNaSala(l, arteDe(l), d.u, d.v);
    b.x = p.x; b.y = p.y; b.sala = l.chave; b.escala = l.gente;
    if (!rh) { b.parado = { sala: l.chave, u: d.u, v: d.v }; b.destino = assinatura(d); }
    return true;
  };
  for (const a of estado.agentes) {
    if (a.status !== 'ativo') continue;
    vivos.add(a.chave);
    if (sim.bonecos.has(a.chave)) continue;
    const b = novoBoneco(a.chave, false, agora);
    if (colocar(b, a)) sim.bonecos.set(a.chave, b);
  }
  if (!sim.bonecos.has(CHAVE_DONO)) {
    const b = novoBoneco(CHAVE_DONO, true, agora);
    if (colocar(b, null)) sim.bonecos.set(CHAVE_DONO, b);
  }
  for (const chave of [...sim.bonecos.keys()]) {
    if (vivos.has(chave)) continue;
    sim.bonecos.delete(chave);
    for (const mapa of sim.postos.values()) mapa.delete(chave);
  }
  // fim de reunião libera a plateia para a próxima começar do centro
  if (!estado.reuniao) for (const k of [...sim.postos.keys()]) if (k.startsWith('@reuniao:')) sim.postos.delete(k);
  if (sim.bonecos.size > 0) sim.iniciada = true;
}

function assinatura(d: Destino): string { return d.sala + '|' + d.u.toFixed(3) + '|' + d.v.toFixed(3); }

/**
 * Destino de um passeio de ambiente. Só para quem está livre: o balão é claro (bastidor) e o
 * passeio é cancelado na hora se chegar trabalho real ou reunião.
 */
function escolherPasseio(mundo: Mundo, setorDoAgente: string, chave: string, agora: number): Omit<Missao, 'chegou'> | null {
  const r = semente(chave + Math.floor(agora / 1000));
  const fica = 5000 + r * 6000;
  const copa = loteEspecial(mundo, 'copa');
  const convivencia = loteEspecial(mundo, 'convivencia');
  if (r < 0.32 && copa) return { sala: copa.chave, ficar: fica, balao: 'café...', tipoBalao: 'claro' };
  if (r < 0.44 && convivencia) return { sala: convivencia.chave, ficar: fica, balao: 'uma pausa...', tipoBalao: 'claro' };
  // visita a outro setor (de equipe, não sala de estrutura)
  const outros = [...mundo.lotes.values()].filter((l) => l.setor.tipo === 'setor' && l.chave !== setorDoAgente);
  if (!outros.length) return null;
  const alvo = outros[Math.floor(semente(chave + 'v' + Math.floor(agora / 1000)) * outros.length)];
  return { sala: alvo.chave, ficar: fica, balao: `passando no ${alvo.setor.nome}...`, tipoBalao: 'claro' };
}

/** avança todos os bonecos em `dt` segundos. */
export function avancar(sim: Simulacao, mundo: Mundo, estado: EstadoEscritorio, arteDe: (l: Lote) => ArteSala | null, dt: number, agora: number): void {
  const porChave = new Map<string, AgenteResumo>();
  for (const a of estado.agentes) porChave.set(a.chave, a);
  let passeando = 0;
  for (const b of sim.bonecos.values()) if (b.missoes.some((m) => m.tipoBalao === 'claro')) passeando++;

  for (const b of sim.bonecos.values()) {
    const a = porChave.get(b.chave) ?? null;
    const livre = !b.dono && a?.estado === 'livre';

    // teatro livre: frase de bastidor e passeio raro à Copa, só para quem está livre e na mesa
    if (livre && a && !b.andando && !b.missoes.length) {
      if (agora > b.proximaFrase) {
        b.proximaFrase = agora + 14000 + Math.random() * 40000;
        if (a.frases.length) b.frase = { texto: a.frases[Math.floor(Math.random() * a.frases.length)], ate: agora + 4200 };
      }
      if (agora > b.proximoPasseio) {
        b.proximoPasseio = agora + 45000 + Math.random() * 110000;
        // gente circulando pelos corredores é o que faz o andar parecer um prédio só (pedido do
        // dono): café, uma passada no setor de um colega, a convivência.
        // Teto de quem passeia ao mesmo tempo, para o escritório não virar um formigueiro.
        const teto = Math.max(4, Math.min(10, Math.round(estado.agentes.length * 0.07)));
        const ida = passeando < teto ? escolherPasseio(mundo, a.setor_chave, b.chave, agora) : null;
        if (ida) { b.missoes.push({ ...ida, chegou: null }); passeando++; }
      }
    }
    // missão não sobrevive a um chamado real (reunião, trabalho novo não cancela: o agente termina a visita)
    if (b.missoes.length && a && (a.estado === 'reuniao' || a.estado === 'convivencia')) b.missoes.length = 0;
    while (b.missoes.length && !mundo.lotes.has(b.missoes[0].sala)) b.missoes.shift();

    const d = destinoDe(sim, mundo, estado, b, a);
    if (d) {
      const ass = assinatura(d);
      if (ass !== b.destino) {
        b.destino = ass;
        b.trechos = rota(mundo, arteDe, { p: { x: b.x, y: b.y }, sala: b.sala }, d, b.faixa);
        b.parado = null;
      }
      if (!b.trechos.length && !b.parado) b.parado = { sala: d.sala, u: d.u, v: d.v };
    }

    let resta = VELOCIDADE * dt;
    b.andando = b.trechos.length > 0;
    while (resta > 0 && b.trechos.length) {
      const alvo = b.trechos[0];
      // escala menor (auditório) também anda mais devagar na tela, senão parece patinar
      const dist = distanciaNoChao(b, alvo);
      if (alvo.sala === null) b.sala = null;
      if (Math.abs(alvo.x - b.x) > 0.5) b.virado = alvo.x < b.x;
      if (dist <= resta) {
        b.x = alvo.x; b.y = alvo.y; b.escala = alvo.escala; b.sala = alvo.sala;
        b.trechos.shift(); resta -= dist;
      } else {
        const k = resta / dist;
        b.x += (alvo.x - b.x) * k; b.y += (alvo.y - b.y) * k; b.escala += (alvo.escala - b.escala) * k;
        resta = 0;
      }
    }
    if (b.andando) b.fase += dt * 11;
    else if (b.parado) {
      const l = mundo.lotes.get(b.parado.sala);
      if (l) {
        const p = pontoNaSala(l, arteDe(l), b.parado.u, b.parado.v);
        b.x = p.x; b.y = p.y; b.sala = l.chave; b.escala = l.gente;
        // parado, olha para o meio da sala (quem está à direita vira para a esquerda)
        if (!b.dono) b.virado = b.parado.u > b.parado.v + 0.02;
      }
    }

    const m = b.missoes[0];
    if (m && !b.andando && b.sala === m.sala) {
      if (m.chegou === null) m.chegou = agora;
      else if (agora - m.chegou > m.ficar) b.missoes.shift();
    }
    if (b.frase && agora > b.frase.ate) b.frase = null;
  }
  for (const [k, v] of sim.falas) if (agora > v.ate) sim.falas.delete(k);
  for (const [k, v] of sim.digitando) if (agora > v) sim.digitando.delete(k);
  for (const [k, v] of sim.subagentes) if (agora > v.ate) sim.subagentes.delete(k);
}
