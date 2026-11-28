/**
 * Fuso horário da cena. Vem de `fuso` em escritorio/config.json (injetado pelo vite.config.ts na
 * construção). Sem esse campo, vale o fuso do próprio aparelho.
 */
declare const __FUSO_CONFIG__: string | undefined;

function valido(f: unknown): f is string {
  if (typeof f !== 'string' || !f) return false;
  try { new Intl.DateTimeFormat('pt-BR', { timeZone: f }); return true; } catch { return false; }
}

export const FUSO: string = valido(typeof __FUSO_CONFIG__ === 'string' ? __FUSO_CONFIG__ : undefined)
  ? (__FUSO_CONFIG__ as string)
  : (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

/** Diferença, em ms, entre a hora de parede no fuso da cena e o UTC naquele instante. */
function deslocamentoMs(instante: number): number {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(instante));
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second')) - Math.floor(instante / 1000) * 1000;
}

/** O instante (ms UTC) em que a parede do fuso da cena marca esta data e hora. */
export function instanteNoFuso(ano: number, mes0: number, dia: number, hora: number, minuto: number): number {
  const ingenuo = Date.UTC(ano, mes0, dia, hora, minuto, 0);
  const primeiro = ingenuo - deslocamentoMs(ingenuo);
  return ingenuo - deslocamentoMs(primeiro);
}
