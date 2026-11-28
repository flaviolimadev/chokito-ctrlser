import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Heart, ImageOff } from "lucide-react";
import { buscarItem } from "@/lib/catalogo";
import { useFavoritar } from "@/hooks/useFavoritar";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import NaoEncontrado from "./NaoEncontrado";

export default function Detalhe() {
  const { id } = useParams();
  const numero = Number(id);
  const favoritar = useFavoritar();

  const item = useQuery({
    queryKey: ["item", numero],
    queryFn: () => buscarItem(numero),
    enabled: Number.isInteger(numero) && numero > 0,
    retry: false,
  });

  usePageTitle(item.data?.titulo ?? "Item");

  if (!Number.isInteger(numero) || numero <= 0 || item.isError) {
    return <NaoEncontrado />;
  }

  if (item.isLoading || !item.data) {
    return (
      <div className="grid gap-8 md:grid-cols-2">
        <Skeleton className="aspect-[4/3] rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  const dado = item.data;

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Voltar para a vitrine
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="aspect-[4/3] overflow-hidden rounded-xl border bg-muted">
          {dado.imagem_url ? (
            <img src={dado.imagem_url} alt={dado.titulo} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              <ImageOff className="h-10 w-10" />
            </div>
          )}
        </div>

        <div className="space-y-4">
          {dado.categoria && (
            <Link to={`/?categoria=${encodeURIComponent(dado.categoria.slug)}`}>
              <Badge variant="secondary">{dado.categoria.nome}</Badge>
            </Link>
          )}
          <h1 className="text-3xl font-bold tracking-tight">{dado.titulo}</h1>
          {dado.preco_texto && <p className="text-2xl font-semibold text-primary">{dado.preco_texto}</p>}
          {dado.descricao && (
            <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{dado.descricao}</p>
          )}
          <Button variant={dado.favorito ? "secondary" : "default"} onClick={() => favoritar(dado)}>
            <Heart className={dado.favorito ? "h-4 w-4 fill-primary text-primary" : "h-4 w-4"} />
            {dado.favorito ? "Nos seus favoritos" : "Salvar nos favoritos"}
          </Button>
        </div>
      </div>
    </div>
  );
}
