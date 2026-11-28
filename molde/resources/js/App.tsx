import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import PrivateRoute from "@/components/PrivateRoute";
import PublicRoute from "@/components/PublicRoute";
import Casca from "@/components/Casca";

import Vitrine from "./pages/Vitrine";
import Detalhe from "./pages/Detalhe";
import Favoritos from "./pages/Favoritos";
import Perfil from "./pages/Perfil";
import Entrar from "./pages/Entrar";
import Cadastro from "./pages/Cadastro";
import NaoEncontrado from "./pages/NaoEncontrado";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Sonner position="bottom-center" />
        <BrowserRouter>
          <Routes>
            <Route element={<Casca />}>
              {/* Públicas */}
              <Route path="/" element={<Vitrine />} />
              <Route path="/item/:id" element={<Detalhe />} />

              {/* Só para quem não entrou */}
              <Route path="/entrar" element={<PublicRoute><Entrar /></PublicRoute>} />
              <Route path="/cadastro" element={<PublicRoute><Cadastro /></PublicRoute>} />

              {/* Logado */}
              <Route path="/favoritos" element={<PrivateRoute><Favoritos /></PrivateRoute>} />
              <Route path="/perfil" element={<PrivateRoute><Perfil /></PrivateRoute>} />

              <Route path="*" element={<NaoEncontrado />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
