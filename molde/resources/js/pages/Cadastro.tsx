import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { apiErrorMessage } from "@/lib/api";
import { usePageTitle } from "@/hooks/usePageTitle";
import CaixaAuth from "@/components/CaixaAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Cadastro() {
  usePageTitle("Criar conta");
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destino = (location.state as { de?: string } | null)?.de || "/";

  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", password_confirmation: "" });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const campo = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    if (form.password.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
    if (form.password !== form.password_confirmation) return setErro("As senhas não conferem.");
    setEnviando(true);
    try {
      await register({ ...form, name: form.name.trim(), email: form.email.trim().toLowerCase() });
      toast.success("Conta criada. Boas-vindas!");
      navigate(destino, { replace: true });
    } catch (err) {
      setErro(apiErrorMessage(err, "Não foi possível criar a conta agora."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <CaixaAuth titulo="Criar conta" subtitulo="Leva menos de um minuto.">
      <form onSubmit={enviar} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Nome</Label>
          <Input id="name" autoComplete="name" required maxLength={100} value={form.name} onChange={campo("name")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" autoComplete="email" required maxLength={150} value={form.email} onChange={campo("email")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Telefone (opcional)</Label>
          <Input id="phone" type="tel" autoComplete="tel" placeholder="Com DDD, só números" value={form.phone} onChange={campo("phone")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <Input id="password" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={campo("password")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password_confirmation">Repita a senha</Label>
          <Input id="password_confirmation" type="password" autoComplete="new-password" required value={form.password_confirmation} onChange={campo("password_confirmation")} />
        </div>
        {erro && <p className="text-sm text-destructive" role="alert">{erro}</p>}
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? "Criando..." : "Criar conta"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link to="/entrar" state={location.state} className="font-medium text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </CaixaAuth>
  );
}
