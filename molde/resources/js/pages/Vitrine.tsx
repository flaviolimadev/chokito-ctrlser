import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { listarCategorias, listarItens } from "@/lib/catalogo";
import { useFavoritar } from "@/hooks/useFavoritar";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useConfiguracoes } from "@/hooks/useConfiguracoes";
import { brand } from "@/lib/brand";
import { cn } from "@/lib/utils";
import ItemCard from "@/components/ItemCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function Vitrine() {
  usePageTitle();
  const [params, setParams] = useSearchParams();
  const config = useConfiguracoes();
  const categoria = params.get("categoria") ?? "";
  const busca = params.get("busca") ?? "";
  const page = Math.max(1, Number(params.get("pagina")) || 1);
  const [texto, setTexto] = useState(busca);
  const favoritar = useFavoritar();

  const categorias = useQuery({ queryKey: ["categorias"], queryFn: listarCategorias });
  const itens = useQuery({
    queryKey: ["itens", categoria, busca, page],
    queryFn: () => listarItens({ categoria, busca, page }),
    placeholderData: keepPreviousData,
  });

  const mudar = (novo: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(novo).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("pagina" in novo)) next.delete("pagina");
    setParams(next);
  };

  const meta = itens.data?.meta;

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{brand.nome}</h1>
        <p className="text-muted-foreground">{config("app.slogan") ?? brand.descricao}</p>
      </section>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          mudar({ busca: texto.trim() });
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar na vitrine"
            className="pl-9"
            maxLength={100}
          />
        </div>
        <Button type="submit">Buscar</Button>
      </form>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <Filtro ativo={!categoria} onClick={() => mudar({ categoria: "" })}>
          Todas
        </Filtro>
        {categorias.data?.map((c) => (
          <Filtro key={c.id} ativo={categoria === c.slug} onClick={() => mudar({ categoria: c.slug })}>
            {c.nome} <span className="opacity-60">({c.total})</span>
          </Filtro>
        ))}
      </div>

      {itens.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      ) : itens.isError ? (
        <Aviso texto="Não foi possível carregar a vitrine. Tente de novo em instantes." />
      ) : itens.data && itens.data.data.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {itens.data.data.map((item) => (
            <ItemCard key={item.id} item={item} onFavoritar={favoritar} />
          ))}
        </div>
      ) : (
        <Aviso texto={busca ? `Nada encontrado para "${busca}".` : "Nenhum item nesta categoria ainda."} />
      )}

      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            disabled={page <= 1}
            onClick={() => mudar({ pagina: String(page - 1) })}
          >
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {meta.current_page} de {meta.last_page}
          </span>
          <Button
            variant="outline"
            disabled={page >= meta.last_page}
            onClick={() => mudar({ pagina: String(page + 1) })}
          >
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}

function Filtro({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors",
        ativo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function Aviso({ texto }: { texto: string }) {
  return <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">{texto}</div>;
}
