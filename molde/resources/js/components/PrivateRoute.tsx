import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface PrivateRouteProps {
  children: React.ReactNode;
}

export default function PrivateRoute({ children }: PrivateRouteProps) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    // Guarda de onde veio para voltar depois de entrar.
    return <Navigate to="/entrar" replace state={{ de: location.pathname }} />;
  }

  return <>{children}</>;
}
