/**
 * Estilo visual da arte do escritório. Desde 17/nov/2026 o PADRÃO é o pixel art com tema de jogo
 * (aprovado pelo Dono); o diorama 3D antigo continua disponível como opção.
 *
 * ?estilo=diorama volta ao 3D e fica lembrado no navegador; ?estilo=pixel volta ao padrão.
 * (?estilo=padrao, nome usado no piloto quando o 3D era o padrão, ainda leva ao 3D.)
 * A peça que ainda não tem versão pixel cai na arte 3D. Por isso toda arte 3D nova (pool de vagas do RH,
 * arte própria de agente ou setor) ganha o gêmeo pixel em scripts/arte/pixel/gemeos.mjs, e
 * `gemeos.mjs conferir` acusa peça 3D sem par antes do deploy.
 */
import pixelBruto from './arte.pixel.json';
import type { ManifestoArte } from './contrato';
import { marcarPixel } from './cena/arte';
import './ui/estilo-pixel.css';
import './ui/estilo-pixel-abas.css';

export type Estilo = 'diorama' | 'pixel';
const CHAVE = 'escritorio:estilo';

function lerEstilo(): Estilo {
  // KIT LOCAL: só o pixel art viaja no kit (é o visual padrão do painel de origem desde 17/nov).
  return 'pixel';
  if (typeof window === 'undefined') return 'pixel';
  try {
    const q = new URLSearchParams(window.location.search).get('estilo');
    if (q === 'pixel') { window.localStorage.setItem(CHAVE, 'pixel'); return 'pixel'; }
    if (q === 'diorama' || q === 'padrao') { window.localStorage.setItem(CHAVE, 'diorama'); return 'diorama'; }
    const salvo = window.localStorage.getItem(CHAVE);
    return salvo === 'diorama' || salvo === 'padrao' ? 'diorama' : 'pixel';
  } catch {
    return 'pixel';
  }
}

/** Estilo da sessão. Também marca <html data-estilo>, que liga o tema de jogo (ui/estilo-pixel.css). */
export function estiloAtivo(): Estilo {
  const e = lerEstilo();
  if (typeof document !== 'undefined') {
    if (e === 'pixel') document.documentElement.dataset.estilo = 'pixel';
    else delete document.documentElement.dataset.estilo; // o HTML do servidor já vem marcado como pixel
  }
  return e;
}

/** Arte de interface (ex.: o cérebro do Córtex) na versão do estilo ativo, se existir. */
export function arteUi(src: string): string {
  if (estiloAtivo() !== 'pixel') return src;
  const ui = (pixelBruto as unknown as { ui?: Record<string, string> }).ui;
  const nome = src.split('/').pop() || '';
  return ui?.[nome] ?? src;
}

type Grupo = keyof ManifestoArte;
const GRUPOS: Grupo[] = ['retratos', 'sprites', 'salas', 'props'];

/** Devolve o manifesto com as peças do piloto por cima, quando o estilo pixel está ligado. */
export function comEstilo(base: ManifestoArte): ManifestoArte {
  if (estiloAtivo() !== 'pixel') return base;
  const pixel = pixelBruto as unknown as Partial<Record<Grupo, Record<string, { src: string; grade?: number }>>>;
  const saida = { ...base } as ManifestoArte;
  for (const g of GRUPOS) {
    const extra = pixel[g];
    if (!extra) continue;
    for (const p of Object.values(extra)) if (p?.src) marcarPixel(p.src, p.grade ?? 1);
    (saida as unknown as Record<Grupo, Record<string, unknown>>)[g] = { ...base[g], ...extra };
  }
  return saida;
}
