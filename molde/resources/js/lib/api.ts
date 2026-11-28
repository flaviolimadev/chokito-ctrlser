import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL ?? '/api') + '/v1',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:expirou'));
      // Só manda para a tela de entrar quem estava numa área logada.
      const area = ['/favoritos', '/perfil'];
      if (area.some((p) => window.location.pathname.startsWith(p))) {
        window.location.href = '/entrar';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export function apiErrorMessage(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
    ?.response?.data;
  if (data?.message) return data.message;
  const first = data?.errors && Object.values(data.errors)[0];
  return Array.isArray(first) ? first[0] : fallback;
}
