import { Link } from "react-router-dom";
import { Heart, ImageOff } from "lucide-react";
import type { Item } from "@/lib/catalogo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ItemCardProps {
  item: Item;
  onFavoritar?: (item: Item) => void;
}

export default function ItemCard({ item, onFavoritar }: ItemCardProps) {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      <Link to={`/item/${item.id}`} className="block aspect-[4/3] bg-muted">
        {item.imagem_url ? (
          <img src={item.imagem_url} alt={item.titulo} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
          </div>
        )}
      </Link>

      {onFavoritar && (
        <button
          type="button"
          onClick={() => onFavoritar(item)}
          aria-label={item.favorito ? "Tirar dos favoritos" : "Salvar nos favoritos"}
          className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-card/90 shadow"
        >
          <Heart className={cn("h-4 w-4", item.favorito ? "fill-primary text-primary" : "text-muted-foreground")} />
        </button>
      )}

      <Link to={`/item/${item.id}`} className="flex flex-1 flex-col gap-2 p-4">
        {item.categoria && (
          <Badge variant="secondary" className="w-fit">
            {item.categoria.nome}
          </Badge>
        )}
        <h3 className="font-semibold leading-snug line-clamp-2">{item.titulo}</h3>
        {item.descricao && <p className="text-sm text-muted-foreground line-clamp-2">{item.descricao}</p>}
        {item.preco_texto && <p className="mt-auto pt-1 font-semibold text-primary">{item.preco_texto}</p>}
      </Link>
    </div>
  );
}
