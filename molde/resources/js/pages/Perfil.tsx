import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import api, { apiErrorMessage } from "@/lib/api";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Perfil() {
  usePageTitle("Perfil");
  const { user, setUser } = useAuth();

  const [nome, setNome] = useState(user?.name ?? "");
  const [telefone, setTelefone] = useState(user?.phone ?? "");
  const [foto, setFoto] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);

  const [senhas, setSenhas] = useState({ current_password: "", password: "", password_confirmation: "" });
  const [trocando, setTrocando] = useState(false);

  const escolherFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      toast.error("A foto pode ter no máximo 2 MB.");
      return;
    }
    setFoto(f);
    setPrevia(URL.createObjectURL(f));
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const corpo = new FormData();
      corpo.append("name", nome.trim());
      corpo.append("phone", telefone.replace(/\D/g, ""));
      if (foto) corpo.append("avatar", foto);
      // POST porque o PHP não lê arquivo enviado por PUT.
      const { data } = await api.post("/profile", corpo, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setUser(data.user);
      setFoto(null);
      toast.success(data.message ?? "Perfil atualizado.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Não foi possível salvar o perfil."));
    } finally {
      setSalvando(false);
    }
  };

  const trocarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senhas.password.length < 8) return toast.error("A nova senha precisa ter pelo menos 8 caracteres.");
    if (senhas.password !== senhas.password_confirmation) return toast.error("As senhas não conferem.");
    setTrocando(true);
    try {
      const { data } = await api.post("/profile/change-password", senhas);
      toast.success(data.message ?? "Senha alterada.");
      setSenhas({ current_password: "", password: "", password_confirmation: "" });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Não foi possível trocar a senha."));
    } finally {
      setTrocando(false);
    }
  };

  const iniciais = (user?.name ?? "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Seu perfil</h1>

      <form onSubmit={salvar} className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <Avatar className="h-20 w-20">
            <AvatarImage src={previa ?? user?.avatar_url ?? undefined} alt="" />
            <AvatarFallback className="text-lg">{iniciais}</AvatarFallback>
          </Avatar>
          <div className="space-y-1">
            <Button type="button" variant="outline" size="sm" onClick={() => arquivo.current?.click()}>
              <Camera className="h-4 w-4" /> Trocar foto
            </Button>
            <p className="text-xs text-muted-foreground">JPG ou PNG, até 2 MB.</p>
          </div>
          <input ref={arquivo} type="file" accept="image/*" className="hidden" onChange={escolherFoto} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="nome">Nome</Label>
          <Input id="nome" required maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" value={user?.email ?? ""} disabled />
        </div>
        <div className="space-y-2">
          <Label htmlFor="telefone">Telefone (opcional)</Label>
          <Input id="telefone" type="tel" placeholder="Com DDD, só números" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </div>
        <Button type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar perfil"}
        </Button>
      </form>

      <form onSubmit={trocarSenha} className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Trocar senha</h2>
        <div className="space-y-2">
          <Label htmlFor="atual">Senha atual</Label>
          <Input id="atual" type="password" autoComplete="current-password" required value={senhas.current_password} onChange={(e) => setSenhas((s) => ({ ...s, current_password: e.target.value }))} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="nova">Nova senha</Label>
          <Input id="nova" type="password" autoComplete="new-password" required minLength={8} value={senhas.password} onChange={(e) => setSenhas((s) => ({ ...s, password: e.target.value }))} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirma">Repita a nova senha</Label>
          <Input id="confirma" type="password" autoComplete="new-password" required value={senhas.password_confirmation} onChange={(e) => setSenhas((s) => ({ ...s, password_confirmation: e.target.value }))} />
        </div>
        <Button type="submit" variant="secondary" disabled={trocando}>
          {trocando ? "Trocando..." : "Trocar senha"}
        </Button>
      </form>
    </div>
  );
}
