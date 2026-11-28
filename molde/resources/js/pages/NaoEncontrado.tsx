import { Link } from "react-router-dom";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/button";

export default function NaoEncontrado() {
  usePageTitle("Página não encontrada");
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço pode ter mudado ou o item saiu da vitrine.</p>
      <Button asChild>
        <Link to="/">Voltar para a vitrine</Link>
      </Button>
    </div>
  );
}
