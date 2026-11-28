#!/usr/bin/env node
// Checagem de coerência do escritório. Só leitura, sem dependência. Sai com código 1 se houver defeito.
//
//   node scripts/checar-escritorio.mjs
//
// Confere: fichas (.claude/agents) x elenco x catálogo; frontmatter e linhas obrigatórias; chefe e parent;
// líder de setor; arte (manifesto e disco); arte repetida; pools; ponteiros memory/<arquivo>.md em ficha,
// skill e CLAUDE.md; índice da memória; termos do produto fora da linha do limite nas fichas de sistemas.
// Defeito (D) faz o script sair com 1. Aviso (A) só informa.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const p = (...xs) => join(RAIZ, ...xs);

const defeitos = [];
const avisos = [];
const D = (m) => defeitos.push(m);
const A = (m) => avisos.push(m);

const lerTexto = (f) => readFileSync(f, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
function lerJson(f, rotulo) {
  if (!existsSync(f)) { D(`${rotulo}: arquivo não existe (${f})`); return null; }
  try { return JSON.parse(lerTexto(f)); } catch (e) { D(`${rotulo}: JSON inválido (${e.message})`); return null; }
}
const listar = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith(ext)) : []);

// ------------------------------------------------------------------ leitura
const DIR_AGENTES = p(".claude", "agents");
const DIR_SKILLS = p(".claude", "skills");
const DIR_MEMORIA = p("memory");
const DIR_ARTE = p("escritorio", "dashboard", "public");

const elenco = lerJson(p("escritorio", "estado", "elenco.json"), "elenco.json");
const catalogo = lerJson(p("catalogo", "catalog.json"), "catalog.json");
const manifesto = lerJson(p("escritorio", "dashboard", "src", "escritorio", "arte.gen.json"), "arte.gen.json");

const arquivosFicha = listar(DIR_AGENTES, ".md").sort();
const fichas = new Map(); // chave -> { texto, fm, setorNome }
for (const nome of arquivosFicha) {
  const chave = nome.replace(/\.md$/, "");
  const texto = lerTexto(join(DIR_AGENTES, nome));
  const m = texto.match(/^---\n([\s\S]*?)\n---\n/);
  const fm = {};
  if (m) for (const l of m[1].split("\n")) { const k = l.match(/^([A-Za-z_]+):\s*(.*)$/); if (k) fm[k[1]] = k[2].trim(); }
  const setorNome = (texto.match(/^Voce e [^\n]*? no setor (.+?) do escritorio\./m) || [])[1] || null;
  fichas.set(chave, { texto, fm, hasFm: !!m, setorNome });
}

const agentes = elenco?.agentes ?? [];
const setores = elenco?.setores ?? [];
const catAg = catalogo?.agents ?? [];
const porChaveElenco = new Map(agentes.map((a) => [a.chave, a]));
const porChaveCat = new Map(catAg.map((a) => [a.key, a]));
const setorPorChave = new Map(setores.map((s) => [s.chave, s]));

// -------------------------------------------- 1. ficha x elenco x catálogo
for (const k of fichas.keys()) {
  if (!porChaveElenco.has(k)) D(`ficha sem entrada no elenco: ${k}`);
  if (!porChaveCat.has(k)) D(`ficha sem entrada no catálogo: ${k}`);
}
for (const k of porChaveElenco.keys()) if (!fichas.has(k)) D(`elenco sem ficha em .claude/agents: ${k}`);
for (const k of porChaveCat.keys()) if (!fichas.has(k)) D(`catálogo sem ficha em .claude/agents: ${k}`);
for (const k of porChaveElenco.keys()) if (!porChaveCat.has(k)) D(`elenco sem entrada no catálogo: ${k}`);
for (const k of porChaveCat.keys()) if (!porChaveElenco.has(k)) D(`catálogo sem entrada no elenco: ${k}`);
if (new Set(agentes.map((a) => a.chave)).size !== agentes.length) D("elenco com chave de agente repetida");
if (new Set(catAg.map((a) => a.key)).size !== catAg.length) D("catálogo com key repetida");

// -------------------------------------------- 2. frontmatter e linhas obrigatórias
for (const [k, f] of fichas) {
  if (!f.hasFm) { D(`${k}.md: sem frontmatter`); continue; }
  if (f.fm.name !== k) D(`${k}.md: name do frontmatter ("${f.fm.name ?? ""}") diferente do arquivo`);
  if (!f.fm.tools) D(`${k}.md: sem tools declaradas no frontmatter`);
  if (!f.fm.description) D(`${k}.md: sem description no frontmatter`);
  if (!f.fm.model) A(`${k}.md: sem model no frontmatter`);
  for (const linha of ["Sobre voce:", "Personalidade:", "Habilidades:"]) {
    if (!new RegExp(`^${linha}`, "m").test(f.texto)) D(`${k}.md: falta a linha "${linha}"`);
  }
}

// -------------------------------------------- 3. campos do elenco, chefe, parent, líder
const CAMPOS = ["chave", "setor", "nome", "cargo", "lider", "chefe", "perfil", "modelo", "genero", "arte", "frases",
  "personalidade", "bio", "o_que_faz", "habilidades", "origem", "agente_claude"];
for (const a of agentes) {
  for (const c of CAMPOS) if (!(c in a)) D(`elenco: ${a.chave} sem o campo "${c}"`);
  if (a.agente_claude && a.agente_claude !== a.chave) D(`elenco: ${a.chave} com agente_claude diferente da chave`);
  if (!setorPorChave.has(a.setor)) D(`elenco: ${a.chave} em setor que não existe (${a.setor})`);
  if (a.chefe == null) { if (a.chave !== "diretor") D(`elenco: ${a.chave} sem chefe`); }
  else if (!porChaveElenco.has(a.chefe)) D(`elenco: chefe de ${a.chave} não existe (${a.chefe})`);
  const f = fichas.get(a.chave);
  if (f && a.chefe) {
    const m = f.texto.match(/^Voc[eê] responde a:\s*([a-z0-9-]+)/m);
    if (m && m[1] !== a.chefe) A(`${a.chave}: ficha diz que responde a "${m[1]}", elenco diz chefe "${a.chefe}"`);
  }
  if (f && a.modelo && f.fm.model && f.fm.model !== a.modelo) A(`${a.chave}: model da ficha (${f.fm.model}) difere do elenco (${a.modelo})`);
}
for (const c of catAg) {
  if (c.parent != null && !porChaveCat.has(c.parent)) D(`catálogo: parent de ${c.key} não existe (${c.parent})`);
  if (!setorPorChave.has(c.setor)) D(`catálogo: ${c.key} em setor que não existe (${c.setor})`);
  const e = porChaveElenco.get(c.key);
  if (e && e.setor !== c.setor) D(`catálogo e elenco discordam do setor de ${c.key} (${c.setor} x ${e.setor})`);
  if (c.tipo !== "dominio" && c.tipo !== "sub") D(`catálogo: ${c.key} com tipo inesperado (${c.tipo})`);
  if (e && e.lider && c.tipo !== "dominio") D(`catálogo: líder ${c.key} deveria ser tipo "dominio"`);
  if (e && !e.lider && c.tipo !== "sub") D(`catálogo: ${c.key} deveria ser tipo "sub"`);
  if (e && !e.lider && e.chefe && c.parent !== e.chefe) D(`catálogo: parent de ${c.key} (${c.parent}) difere do chefe no elenco (${e.chefe})`);
}
for (const s of setores) {
  if (s.tipo !== "setor") continue;
  if (!s.lider_chave) { D(`setor ${s.chave}: sem lider_chave`); continue; }
  const l = porChaveElenco.get(s.lider_chave);
  if (!l) D(`setor ${s.chave}: lider_chave não existe (${s.lider_chave})`);
  else if (l.setor !== s.chave) D(`setor ${s.chave}: líder ${s.lider_chave} está em outro setor (${l.setor})`);
  else if (!l.lider) D(`setor ${s.chave}: ${s.lider_chave} não está marcado lider:true`);
}
for (const a of agentes) if (a.setor && a.lider) {
  const s = setorPorChave.get(a.setor);
  if (s && s.tipo === "setor" && s.lider_chave !== a.chave) D(`${a.chave} é lider:true em ${a.setor}, mas o setor aponta para ${s.lider_chave}`);
}

// -------------------------------------------- 4. arte
function arquivoDaArte(src) { return join(DIR_ARTE, src.replace(/^\//, "")); }
function conferirArte(grupo, chave, rotulo) {
  const e = manifesto?.[grupo]?.[chave];
  if (!e) { D(`arte: ${rotulo} sem ${grupo} no manifesto (${chave})`); return; }
  if (!existsSync(arquivoDaArte(e.src))) D(`arte: ${rotulo} com ${grupo} fora do disco (${e.src})`);
}
const usoArte = new Map();
for (const a of agentes) {
  if (!a.arte) { D(`arte: ${a.chave} sem arte`); continue; }
  usoArte.set(a.arte, [...(usoArte.get(a.arte) ?? []), a.chave]);
  if (manifesto) { conferirArte("retratos", a.arte, `agente ${a.chave}`); conferirArte("sprites", a.arte, `agente ${a.chave}`); }
}
for (const [arte, quem] of usoArte) if (quem.length > 1) D(`arte usada por mais de um agente: ${arte} (${quem.join(", ")})`);
const usoSala = new Map();
for (const s of setores) {
  if (!s.arte) { A(`setor ${s.chave}: sem arte de sala (a cena usa a sala genérica)`); continue; }
  usoSala.set(s.arte, [...(usoSala.get(s.arte) ?? []), s.chave]);
  if (manifesto) conferirArte("salas", s.arte, `setor ${s.chave}`);
}
for (const [arte, quem] of usoSala) if (quem.length > 1) D(`sala usada por mais de um setor: ${arte} (${quem.join(", ")})`);

// -------------------------------------------- 5. pools
for (const v of elenco?.vagas ?? []) {
  if (usoArte.has(v)) D(`pool: ${v} está em uso por ${usoArte.get(v).join(", ")} e continua em vagas`);
  if (manifesto) { conferirArte("retratos", v, `vaga ${v}`); conferirArte("sprites", v, `vaga ${v}`); }
}
for (const v of elenco?.salas_vagas ?? []) {
  if (usoSala.has(v)) D(`pool: ${v} está em uso por ${usoSala.get(v).join(", ")} e continua em salas_vagas`);
  if (manifesto) conferirArte("salas", v, `sala ${v}`);
}
// no pool, vaga ímpar é feminina e par é masculina
for (const a of agentes) {
  const m = /^vaga-(\d+)$/.exec(a.arte ?? "");
  if (!m) continue;
  const esperado = Number(m[1]) % 2 === 1 ? "f" : "m";
  if (a.genero !== esperado) D(`gênero: ${a.chave} usa ${a.arte} (${esperado === "f" ? "feminina" : "masculina"}) mas genero="${a.genero}"`);
}

// -------------------------------------------- 6. ponteiros memory/<arquivo>.md
const existeMemoria = (n) => existsSync(join(DIR_MEMORIA, n + ".md"));
function ponteiros(texto) {
  const r = new Set();
  for (const m of texto.matchAll(/memory[\\/]([A-Za-z0-9_-]+)\.md/g)) r.add(m[1]);
  return r;
}
function conferirPonteiros(rotulo, texto) {
  for (const n of ponteiros(texto)) if (!existeMemoria(n)) D(`${rotulo}: cita memory/${n}.md, que não existe`);
}
for (const [k, f] of fichas) conferirPonteiros(`${k}.md`, f.texto);
let nSkills = 0;
if (existsSync(DIR_SKILLS)) {
  for (const d of readdirSync(DIR_SKILLS)) {
    const f = join(DIR_SKILLS, d, "SKILL.md");
    if (!existsSync(f)) continue;
    nSkills++;
    const t = lerTexto(f);
    const nome = (t.match(/^name:\s*(.+)$/m) || [])[1]?.trim();
    if (nome !== d) D(`skill ${d}: name do frontmatter ("${nome ?? ""}") diferente da pasta`);
    conferirPonteiros(`skill ${d}`, t);
  }
}
if (existsSync(p("CLAUDE.md"))) conferirPonteiros("CLAUDE.md", lerTexto(p("CLAUDE.md")));

// -------------------------------------------- 7. índice da memória
const arquivosMemoria = listar(DIR_MEMORIA, ".md").filter((n) => n !== "MEMORY.md");
let nLinhasIndice = 0;
if (!existsSync(join(DIR_MEMORIA, "MEMORY.md"))) D("memory/MEMORY.md não existe");
else {
  const indice = lerTexto(join(DIR_MEMORIA, "MEMORY.md"));
  // só as linhas de lista contam como entrada do índice (o texto de abertura cita padrao-memoria.md)
  const links = indice
    .split(/\r?\n/)
    .filter((l) => l.startsWith("- ["))
    .flatMap((l) => [...l.matchAll(/\]\(([^)\s]+\.md)\)/g)].map((m) => m[1]));
  nLinhasIndice = links.length;
  const noIndice = new Set(links);
  for (const l of links) if (!existsSync(join(DIR_MEMORIA, l))) D(`índice da memória aponta para arquivo que não existe: ${l}`);
  for (const n of arquivosMemoria) if (!noIndice.has(n)) D(`memory/${n} não tem linha no índice (MEMORY.md)`);
  if (noIndice.size !== links.length) A("índice da memória com o mesmo arquivo em mais de uma linha");
}

// -------------------------------------------- 8. termos do produto nas fichas de sistemas
const SETORES_SISTEMAS = ["Fábrica de Apps", "Apps e PWA", "Qualidade", "Segurança"];
const TERMOS = /rendimento|investimento|investir|\bMLM\b|comiss[aã]o|\bsaque|dep[oó]sito|\bPIX\b|\bticker\b|execute e reporte/i;
let nSistemas = 0;
for (const [k, f] of fichas) {
  if (!f.setorNome || !SETORES_SISTEMAS.includes(f.setorNome)) continue;
  nSistemas++;
  f.texto.split("\n").forEach((linha, i) => {
    if (/plataforma de investimento com rendimento sobre dep[oó]sito/i.test(linha)) return; // a linha do limite
    const m = linha.match(TERMOS);
    if (m) D(`${k}.md linha ${i + 1}: termo do produto fora da linha do limite ("${m[0]}")`);
  });
  if (!/regra 12 do `CLAUDE\.md`/.test(f.texto)) A(`${k}.md: ficha de sistemas sem a linha do limite da casa`);
}

// -------------------------------------------- resumo
const nSetores = setores.filter((s) => s.tipo === "setor").length;
console.log("\nChecagem do escritório\n");
console.log(`  fichas em .claude/agents : ${fichas.size}`);
console.log(`  agentes no elenco        : ${agentes.length}`);
console.log(`  agentes no catálogo      : ${catAg.length}`);
console.log(`  setores (tipo setor)     : ${nSetores} (de ${setores.length} salas)`);
console.log(`  pools livres             : ${(elenco?.vagas ?? []).length} vagas, ${(elenco?.salas_vagas ?? []).length} salas`);
console.log(`  fichas de sistemas       : ${nSistemas}`);
console.log(`  skills                   : ${nSkills}`);
console.log(`  memória                  : ${arquivosMemoria.length} arquivos, ${nLinhasIndice} linhas no índice`);
if (avisos.length) { console.log(`\nAvisos (${avisos.length}):`); for (const a of avisos) console.log(`  A  ${a}`); }
if (defeitos.length) {
  console.log(`\nDefeitos (${defeitos.length}):`);
  for (const d of defeitos) console.log(`  D  ${d}`);
  console.log("\nResultado: COM DEFEITOS\n");
  process.exit(1);
}
console.log("\nResultado: OK, sem defeitos\n");
