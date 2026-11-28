import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";

// Configurações públicas editadas em /admin (Configurações). A API agrupa por grupo:
// { geral: { "app.slogan": "..." }, contato: { "contato.email": "...", "contato.link": "..." } }
type Grupos = Record<string, Record<string, string | null>>;

async function buscarConfiguracoes(): Promise<Record<string, string>> {
  const { data } = await api.get<{ settings: Grupos }>("/settings");
  const plano: Record<string, string> = {};
  Object.values(data.settings ?? {}).forEach((grupo) => {
    Object.entries(grupo ?? {}).forEach(([chave, valor]) => {
      if (typeof valor === "string" && valor.trim() !== "") plano[chave] = valor.trim();
    });
  });
  return plano;
}

/** Lê uma configuração pública. Devolve undefined enquanto carrega ou quando está vazia. */
export function useConfiguracoes() {
  const consulta = useQuery({
    queryKey: ["configuracoes"],
    queryFn: buscarConfiguracoes,
    staleTime: 60_000,
  });
  return (chave: string): string | undefined => consulta.data?.[chave];
}

/** Só aceita link http(s), para não abrir esquema estranho vindo do painel. */
export function linkSeguro(valor: string | undefined): string | undefined {
  if (!valor) return undefined;
  return /^https?:\/\//i.test(valor) ? valor : undefined;
}
