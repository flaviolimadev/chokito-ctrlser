// Marca do app em fonte única no front.
// Os valores vêm de config/brand.php, entregues pela view em window.__BRAND__.
// Sem a view (ex.: teste isolado), valem os padrões abaixo.

export interface Brand {
  nome: string;
  nome_curto: string;
  descricao: string;
  cor_principal: string;
  icone: string;
}

const PADRAO: Brand = {
  nome: "Seu App",
  nome_curto: "Seu App",
  descricao: "Catálogo com vitrine, favoritos e perfil.",
  cor_principal: "#2563eb",
  icone: "/favicon.svg",
};

declare global {
  interface Window {
    __BRAND__?: Partial<Brand>;
  }
}

function limpar(valor: unknown): string | undefined {
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : undefined;
}

const vindo = (typeof window !== "undefined" && window.__BRAND__) || {};

export const brand: Brand = {
  nome: limpar(vindo.nome) ?? PADRAO.nome,
  nome_curto: limpar(vindo.nome_curto) ?? limpar(vindo.nome) ?? PADRAO.nome_curto,
  descricao: limpar(vindo.descricao) ?? PADRAO.descricao,
  cor_principal: limpar(vindo.cor_principal) ?? PADRAO.cor_principal,
  icone: limpar(vindo.icone) ?? PADRAO.icone,
};

/** Converte #rrggbb em "h s% l%" (formato das variáveis do Tailwind). */
export function hexParaHsl(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Aplica a cor principal nas variáveis CSS (primária e anel de foco). */
export function aplicarMarca(): void {
  const hsl = hexParaHsl(brand.cor_principal);
  if (!hsl) return;
  const raiz = document.documentElement.style;
  raiz.setProperty("--primary", hsl);
  raiz.setProperty("--ring", hsl);
}

/** Título da aba: "Página · Nome do app". */
export function tituloDaPagina(pagina?: string): string {
  return pagina ? `${pagina} · ${brand.nome}` : brand.nome;
}
