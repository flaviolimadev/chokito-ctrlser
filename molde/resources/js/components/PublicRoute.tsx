import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface PublicRouteProps {
  children: React.ReactNode;
}

export default function PublicRoute({ children }: PublicRouteProps) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    // Quem já entrou volta para onde estava indo (ou para a vitrine).
    const destino = (location.state as { de?: string } | null)?.de || "/";
    return <Navigate to={destino} replace />;
  }

  return <>{children}</>;
}
