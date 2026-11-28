/**
 * Ícones do Escritório Virtual: SVG de traço simples, cantos retos (combina com o raio zero do tema).
 * Todos herdam a cor do texto (currentColor) e aceitam `tamanho`. São decorativos por padrão
 * (aria-hidden): o rótulo acessível fica no botão que os contém.
 */
import type { ReactNode, SVGProps } from 'react';

export interface IconeProps extends Omit<SVGProps<SVGSVGElement>, 'children'> { tamanho?: number }

function base(desenho: ReactNode) {
  return function Icone({ tamanho = 18, ...resto }: IconeProps) {
    return (
      <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
        strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false" {...resto}>
        {desenho}
      </svg>
    );
  };
}

export const IconeFechar = base(<path d="M5 5l14 14M19 5L5 19" />);
export const IconeVoltar = base(<path d="M20 12H5M11 6l-6 6 6 6" />);
export const IconeEnviar = base(<path d="M3 11l18-7-7 18-3-8-8-3z" />);
export const IconeMais = base(<path d="M12 4v16M4 12h16" />);
export const IconeBusca = base(<><rect x="4" y="4" width="11" height="11" /><path d="M15 15l5 5" /></>);
export const IconeCasa = base(<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>);
export const IconePessoas = base(<><rect x="5" y="4" width="6" height="6" /><path d="M2 20v-5h12v5" /><rect x="15" y="6" width="5" height="5" /><path d="M16 15h6v5" /></>);
export const IconePasta = base(<path d="M3 6h7l2 3h9v10H3z" />);
export const IconeServidor = base(<><rect x="3" y="4" width="18" height="7" /><rect x="3" y="13" width="18" height="7" /><path d="M7 7.5h.01M7 16.5h.01" /></>);
export const IconeChave = base(<><rect x="3" y="9" width="7" height="7" /><path d="M10 12.5h11M17 12.5v4M21 12.5v3" /></>);
export const IconeRelogio = base(<><rect x="3" y="3" width="18" height="18" /><path d="M12 7v5l4 2" /></>);
export const IconeGrafico = base(<><path d="M3 3v18h18" /><path d="M7 16v-4M12 16V7M17 16v-7" /></>);
export const IconeMegafone = base(<><path d="M3 10v4h4l9 5V5l-9 5z" /><path d="M19 9v6" /><path d="M7 14v5h3" /></>);
export const IconeCerebro = base(<><path d="M12 4v16" /><path d="M12 6H8v3H5v6h3v3h4" /><path d="M12 6h4v3h3v6h-3v3h-4" /><path d="M8 12h2M14 12h2" /></>);
export const IconeEngrenagem = base(<><rect x="8" y="8" width="8" height="8" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" /></>);
export const IconeAlerta = base(<><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>);
export const IconeCheck = base(<path d="M4 12l5 5L20 6" />);
export const IconePlay = base(<path d="M7 4l13 8-13 8z" />);
export const IconePausa = base(<path d="M7 4v16M17 4v16" />);
export const IconeLixeira = base(<><path d="M3 6h18M9 6V3h6v3" /><path d="M5 6l1 15h12l1-15" /><path d="M10 10v7M14 10v7" /></>);
export const IconeEditar = base(<><path d="M4 20h4L20 8l-4-4L4 16z" /><path d="M13 7l4 4" /></>);
export const IconeLink = base(<><path d="M10 14l4-4" /><path d="M8 11l-3 3 5 5 3-3" /><path d="M16 13l3-3-5-5-3 3" /></>);
export const IconeUpload = base(<><path d="M12 16V4M6 9l6-6 6 6" /><path d="M4 16v5h16v-5" /></>);
export const IconeTelefone = base(<><rect x="7" y="2" width="10" height="20" /><path d="M11 18h2" /></>);
export const IconeEstrela = base(<path d="M12 3l2.7 6 6.3.6-4.8 4.3 1.5 6.3L12 17l-5.7 3.2 1.5-6.3L3 9.6 9.3 9z" />);

/** Acesso por nome, para listas montadas por dados (ex.: ícone de cada aba). */
export const ICONES = {
  fechar: IconeFechar, voltar: IconeVoltar, enviar: IconeEnviar, mais: IconeMais, busca: IconeBusca, casa: IconeCasa,
  pessoas: IconePessoas, pasta: IconePasta, servidor: IconeServidor, chave: IconeChave, relogio: IconeRelogio,
  grafico: IconeGrafico, megafone: IconeMegafone, cerebro: IconeCerebro, engrenagem: IconeEngrenagem, alerta: IconeAlerta,
  check: IconeCheck, play: IconePlay, pausa: IconePausa, lixeira: IconeLixeira, editar: IconeEditar, link: IconeLink,
  upload: IconeUpload, telefone: IconeTelefone, estrela: IconeEstrela,
} as const;

export type NomeIcone = keyof typeof ICONES;

export function Icone({ nome, ...resto }: IconeProps & { nome: NomeIcone }) {
  const C = ICONES[nome];
  return <C {...resto} />;
}
