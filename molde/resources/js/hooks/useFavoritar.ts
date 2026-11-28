import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { alternarFavorito, type Item } from "@/lib/catalogo";
import { apiErrorMessage } from "@/lib/api";

/** Liga e desliga o favorito. Visitante vai para a tela de entrar. */
export function useFavoritar() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const mutation = useMutation({
    mutationFn: (item: Item) => alternarFavorito(item.id, !item.favorito),
    onSuccess: (favorito) => {
      toast.success(favorito ? "Salvo nos favoritos." : "Removido dos favoritos.");
      qc.invalidateQueries({ queryKey: ["itens"] });
      qc.invalidateQueries({ queryKey: ["item"] });
      qc.invalidateQueries({ queryKey: ["favoritos"] });
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Não foi possível salvar agora.")),
  });

  return (item: Item) => {
    if (!isAuthenticated) {
      toast.info("Entre na sua conta para salvar favoritos.");
      navigate("/entrar", { state: { de: `/item/${item.id}` } });
      return;
    }
    mutation.mutate(item);
  };
}
