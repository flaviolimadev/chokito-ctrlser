#!/usr/bin/env node
// Instalador do escritório. Idempotente: pode rodar quantas vezes quiser.
// Chamado pela skill /escritorio-setup. Faz o trabalho mecânico (config, estado, dependências,
// conferir elenco, catálogo e gancho) e imprime o endereço da dashboard. NÃO sobe o servidor: quem sobe é a skill
// (assim o Claude Code abre a cena no navegador e confirma que carregou).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "..");
const p = (...xs) => join(RAIZ, ...xs);

const ok = (m) => console.log(`  ok   ${m}`);
const info = (m) => console.log(`  ..   ${m}`);
const aviso = (m) => console.log(`  !!   ${m}`);

console.log("\nInstalando o escritório virtual\n");

// 1. Node 20+
const maior = Number(process.versions.node.split(".")[0]);
if (maior < 20) { aviso(`Node ${process.versions.node} detectado. O recomendado é Node 20 ou superior.`); }
else ok(`Node ${process.versions.node}`);

// 2. config.json a partir do exemplo
const cfg = p("escritorio", "config.json");
if (!existsSync(cfg)) {
  // A cena lê "nome" e "dono" no nível de cima do config.json (o exemplo só traz "marca"):
  // completa na criação para a API local não cair nos nomes padrão.
  const base = JSON.parse(readFileSync(p("escritorio", "config.exemplo.json"), "utf8"));
  if (!base.nome) base.nome = base.marca?.nome ?? "Escritório";
  if (!base.dono) base.dono = "dono";
  if (!base.porta) base.porta = base.dashboard?.porta ?? 4178;
  writeFileSync(cfg, JSON.stringify(base, null, 2) + "\n");
  ok('escritorio/config.json criado a partir do exemplo, com "nome" e "dono" (ajuste quando quiser)');
} else {
  ok("escritorio/config.json já existe (não é tocado)");
  try {
    const c = JSON.parse(readFileSync(cfg, "utf8"));
    if (!c.nome || !c.dono) aviso('config.json sem "nome" ou "dono" no nível de cima: a cena usa nomes padrão.');
  } catch { aviso("config.json existe mas não é um JSON válido."); }
}

// 3. estado vivo
const estado = p("escritorio", "estado");
mkdirSync(estado, { recursive: true });
if (!existsSync(join(estado, "eventos.jsonl"))) { writeFileSync(join(estado, "eventos.jsonl"), ""); ok("escritorio/estado/eventos.jsonl criado (vazio)"); }
else ok("escritorio/estado/eventos.jsonl já existe");
if (!existsSync(join(estado, "elenco.json"))) {
  aviso("escritorio/estado/elenco.json não encontrado. O repositório deveria trazê-lo. A cena fica vazia sem ele.");
} else {
  try {
    const el = JSON.parse(readFileSync(join(estado, "elenco.json"), "utf8"));
    ok(`elenco: ${el.setores?.length ?? 0} setores, ${el.agentes?.length ?? 0} agentes`);
  } catch { aviso("elenco.json existe mas não é um JSON válido."); }
}

// 3a. pastas de trabalho que as fichas citam (o kit não as traz)
for (const d of [["projetos"], ["cache", "chrome-pdf"]]) {
  if (!existsSync(p(...d))) { mkdirSync(p(...d), { recursive: true }); ok(`pasta ${d.join("/")} criada`); }
  else ok(`pasta ${d.join("/")} já existe`);
}

// 3b. catálogo (hierarquia que a cena lê junto com o elenco)
if (existsSync(p("catalogo", "catalog.json"))) {
  try {
    const cat = JSON.parse(readFileSync(p("catalogo", "catalog.json"), "utf8"));
    ok(`catálogo: ${cat.agents?.length ?? 0} agentes (confira tudo com: node scripts/checar-escritorio.mjs)`);
  } catch { aviso("catalogo/catalog.json existe mas não é um JSON válido."); }
} else aviso("catalogo/catalog.json não encontrado: a cena fica sem a hierarquia.");

// 4. gancho (liga a atividade dos agentes à cena)
const settings = p(".claude", "settings.json");
if (existsSync(settings) && readFileSync(settings, "utf8").includes("gancho.mjs")) ok("gancho SubagentStart/Stop configurado em .claude/settings.json");
else aviso("gancho não encontrado em .claude/settings.json. A cena não vai reagir aos agentes até configurá-lo.");

// 5. dependências da dashboard
const dash = p("escritorio", "dashboard");
if (existsSync(join(dash, "node_modules"))) ok("dependências da dashboard já instaladas");
else {
  info("instalando dependências da dashboard (pode levar um minuto)...");
  const r = spawnSync("npm", ["install", "--no-fund", "--no-audit"], { cwd: dash, stdio: "inherit" });
  if (r.status === 0) ok("dependências da dashboard instaladas");
  else { aviso("npm install falhou na dashboard. Rode manualmente: npm --prefix escritorio/dashboard install"); process.exitCode = 1; }
}

// 6. porta da config
let porta = 4178;
try { porta = JSON.parse(readFileSync(cfg, "utf8"))?.dashboard?.porta ?? 4178; } catch { /* usa padrão */ }

console.log(`\nPronto. Para abrir a dashboard:\n`);
console.log(`  npm --prefix escritorio/dashboard run dev`);
console.log(`\nEndereço:  http://localhost:${porta}/`);
console.log(`\nDepois é só delegar aos agentes (a cena acende quem está trabalhando) e crescer com /novo-setor.\n`);
