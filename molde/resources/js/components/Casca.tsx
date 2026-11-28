import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Heart, LogIn, LogOut, Mail, MessageCircle, Store, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { linkSeguro, useConfiguracoes } from "@/hooks/useConfiguracoes";
import { brand } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const linkClasse = ({ isActive }: { isActive: boolean }) =>
  cn(
    "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent",
  );

export default function Casca() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const config = useConfiguracoes();
  const email = config("contato.email");
  const link = linkSeguro(config("contato.link"));

  const sair = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg mr-auto">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm">
              {brand.nome_curto.charAt(0).toUpperCase()}
            </span>
            <span className="truncate">{brand.nome_curto}</span>
          </Link>

          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={linkClasse}>
              <Store className="h-4 w-4" />
              <span className="hidden sm:inline">Vitrine</span>
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/favoritos" className={linkClasse}>
                  <Heart className="h-4 w-4" />
                  <span className="hidden sm:inline">Favoritos</span>
                </NavLink>
                <NavLink to="/perfil" className={linkClasse}>
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">{user?.name?.split(" ")[0] || "Perfil"}</span>
                </NavLink>
                <Button variant="ghost" size="sm" onClick={sair} aria-label="Sair">
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <NavLink to="/entrar" className={linkClasse}>
                  <LogIn className="h-4 w-4" />
                  <span>Entrar</span>
                </NavLink>
                <Button asChild size="sm" className="hidden sm:inline-flex">
                  <Link to="/cadastro">Criar conta</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <Outlet />
        </div>
      </main>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground space-y-2">
        {(email || link) && (
          <div className="flex flex-wrap items-center justify-center gap-4">
            {email && (
              <a href={`mailto:${email}`} className="inline-flex items-center gap-1 hover:text-foreground">
                <Mail className="h-3.5 w-3.5" />
                {email}
              </a>
            )}
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-foreground">
                <MessageCircle className="h-3.5 w-3.5" />
                Fale com a gente
              </a>
            )}
          </div>
        )}
        <div>
          {brand.nome} · {new Date().getFullYear()}
        </div>
      </footer>
    </div>
  );
}
