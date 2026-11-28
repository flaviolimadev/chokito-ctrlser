import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error módulo JS puro, sem tipos
import { criarApi } from '../servidor/api.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_KIT = resolve(AQUI, '..', '..');

/** Fuso horário da cena: campo `fuso` do config.json (vazio = fuso do aparelho). */
function fusoDoConfig(): string {
  try {
    const arq = resolve(RAIZ_KIT, 'escritorio', 'config.json');
    return existsSync(arq) ? String(JSON.parse(readFileSync(arq, 'utf8')).fuso || '') : '';
  } catch { return ''; }
}

/** O "servidor" do escritório mora dentro do Vite: /api/escritorio/* lê os arquivos do kit. */
function escritorioLocal(): Plugin {
  const api = criarApi(RAIZ_KIT);
  return {
    name: 'escritorio-local',
    configureServer(s) { s.middlewares.use(api); },
    configurePreviewServer(s) { s.middlewares.use(api); },
  };
}

export default defineConfig({
  plugins: [react(), escritorioLocal()],
  define: { __FUSO_CONFIG__: JSON.stringify(fusoDoConfig()) },
  resolve: { alias: { '@': resolve(AQUI, 'src') } },
  server: { port: Number(process.env.ESCRITORIO_PORTA || 4178), host: '127.0.0.1', strictPort: false },
  preview: { port: Number(process.env.ESCRITORIO_PORTA || 4178), host: '127.0.0.1', strictPort: false },
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
});
