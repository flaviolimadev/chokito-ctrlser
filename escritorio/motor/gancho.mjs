#!/usr/bin/env node
// Gancho do Claude Code para SubagentStart e SubagentStop.
//
// Quando um subagente (um agente do escritório, de .claude/agents) começa ou termina, este gancho grava
// uma linha em escritorio/estado/eventos.jsonl. O servidor local do escritório lê esse arquivo e a cena
// acende a pessoa: ela fica "trabalhando", ganha o balão "no Claude Code: ..." e o cérebro dispara o fio
// até a sala do setor. É assim que o escritório mostra, em tempo real, o que a equipe está fazendo.
//
// Regra de ouro: um gancho NUNCA trava nem atrapalha o Claude Code. Não imprime nada, engole todo erro
// e sai com código 0 em até 1,5 segundo. Nada aqui fala com a internet.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

setTimeout(() => process.exit(0), 1500);
const sair = () => process.exit(0);
process.on('uncaughtException', sair);
process.on('unhandledRejection', sair);

const AQUI = dirname(fileURLToPath(import.meta.url));
const ESTADO = join(AQUI, '..', 'estado');
const FEED = join(ESTADO, 'eventos.jsonl');
const LIMITE_LINHAS = 600; // acima disso, corta para as últimas 300 (o arquivo não cresce sem fim)

function lerEntrada() {
  return new Promise((ok) => {
    let bruto = '';
    try {
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', (d) => { bruto += d; });
      process.stdin.on('end', () => { try { ok(JSON.parse(bruto)); } catch { ok(null); } });
      process.stdin.on('error', () => ok(null));
    } catch { ok(null); }
  });
}

// a última mensagem do subagente pode citar token ou chave: o que parece segredo sai antes do evento
function resumir(m) {
  return String(m || '')
    .replace(/[A-Za-z0-9_\-+/=]{25,}/g, '[oculto]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function cortarSeGrande() {
  try {
    const linhas = readFileSync(FEED, 'utf8').split('\n').filter((l) => l.trim());
    if (linhas.length > LIMITE_LINHAS) writeFileSync(FEED, linhas.slice(-300).join('\n') + '\n');
  } catch { /* sem arquivo ainda */ }
}

try {
  const e = await lerEntrada();
  const evento = e?.hook_event_name;
  const agente = e?.agent_type;
  if (!agente || (evento !== 'SubagentStart' && evento !== 'SubagentStop')) sair();

  const fim = evento === 'SubagentStop';
  const resumo = fim ? resumir(e.last_assistant_message) : '';
  const texto = fim ? (resumo ? `${agente} terminou: ${resumo}` : `${agente} terminou o trabalho.`) : `${agente} começou a trabalhar.`;
  const linha = JSON.stringify({
    id: Date.now(),
    tipo: 'claude.subagente',
    agente_chave: agente,
    setor_chave: null, // o servidor completa pelo elenco
    texto,
    dados: { fase: fim ? 'fim' : 'inicio', fim, subagente: resumir(e.description || e.prompt || agente) || agente, duracao_ms: 10 * 60 * 1000 },
    criado_em: new Date().toISOString(),
  });
  mkdirSync(ESTADO, { recursive: true });
  cortarSeGrande();
  appendFileSync(FEED, linha + '\n');
} catch { /* nunca atrapalha */ }
sair();
