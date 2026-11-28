import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { listarFavoritos } from "@/lib/catalogo";
import { useFavoritar } from "@/hooks/useFavoritar";
import { usePageTitle } from "@/hooks/usePageTitle";
import ItemCard from "@/components/ItemCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function Favoritos() {
  usePageTitle("Favoritos");
  const favoritar = useFavoritar();
  const lista = useQuery({ queryKey: ["favoritos"], queryFn: listarFavoritos });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Seus favoritos</h1>

      {lista.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      ) : lista.isError ? (
        <p className="text-muted-foreground">Não foi possível carregar seus favoritos agora.</p>
      ) : lista.data && lista.data.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lista.data.map((item) => (
            <ItemCard key={item.id} item={item} onFavoritar={favoritar} />
          ))}
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-dashed p-10 text-center">
          <p className="text-muted-foreground">Você ainda não salvou nenhum item.</p>
          <Button asChild>
            <Link to="/">Ver a vitrine</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
