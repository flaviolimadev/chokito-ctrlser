import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "@/lib/api";

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  avatar: string | null;
  avatar_url: string | null;
  member_since: string | null;
}

export interface RegisterData {
  name: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function lerUsuario(): User | null {
  const stored = localStorage.getItem("user");
  if (!stored) return null;
  try {
    return JSON.parse(stored) as User;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("auth_token"));
  const [user, setUserState] = useState<User | null>(lerUsuario);

  const saveSession = (newToken: string, newUser: User) => {
    localStorage.setItem("auth_token", newToken);
    localStorage.setItem("user", JSON.stringify(newUser));
    setToken(newToken);
    setUserState(newUser);
  };

  const clearSession = useCallback(() => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user");
    setToken(null);
    setUserState(null);
  }, []);

  // Sessão vencida (resposta 401 da API): limpa o estado da tela também.
  useEffect(() => {
    window.addEventListener("auth:expirou", clearSession);
    return () => window.removeEventListener("auth:expirou", clearSession);
  }, [clearSession]);

  // Ao abrir com sessão salva, confere o usuário na API.
  useEffect(() => {
    if (!token) return;
    api
      .get("/auth/me")
      .then(({ data }) => {
        if (data?.user) {
          localStorage.setItem("user", JSON.stringify(data.user));
          setUserState(data.user);
        }
      })
      .catch(() => undefined);
    // Só no primeiro carregamento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post("/auth/login", { email, password });
    saveSession(data.token, data.user);
  }, []);

  const register = useCallback(async (formData: RegisterData) => {
    const payload: RegisterData = { ...formData };
    const phone = (payload.phone ?? "").replace(/\D/g, "");
    if (phone) payload.phone = phone;
    else delete payload.phone;
    const { data } = await api.post("/auth/register", payload);
    saveSession(data.token, data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Limpa mesmo se a chamada falhar.
    }
    clearSession();
  }, [clearSession]);

  const setUser = useCallback((next: User) => {
    localStorage.setItem("user", JSON.stringify(next));
    setUserState(next);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, isAuthenticated: !!token, login, register, logout, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
