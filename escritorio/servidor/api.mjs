// Servidor LOCAL do Escritório Virtual: responde as rotas de leitura do contrato do painel de origem
// (/api/escritorio/*) a partir de arquivos do próprio kit. Sem banco, sem login, sem internet.
//
//   escritorio/estado/elenco.json   setores + agentes (personas, arte, chefe)
//   escritorio/estado/eventos.jsonl o que o gancho SubagentStart/Stop do Claude Code grava
//   catalogo/catalog.json           hierarquia e wiki[] de cada agente
//   .claude/agents/*.md             ficha de cada agente (vira as "instruções" na ficha da cena)
//   wiki/**  e  memory/**           a memória da casa (vira a aba Memória e o grafo agentes ↔ memória)
//
// Escrita (demanda, conversa, reunião) não existe aqui: quem trabalha é o Claude Code no terminal,
// e a cena mostra o que ele faz pelo gancho. É montado como middleware do Vite (dev e preview).
import fs from 'node:fs';
import path from 'node:path';

export function criarApi(raizKit) {
  const ARQ = {
    elenco: path.join(raizKit, 'escritorio/estado/elenco.json'),
    eventos: path.join(raizKit, 'escritorio/estado/eventos.jsonl'),
    config: path.join(raizKit, 'escritorio/config.json'),
    catalogo: path.join(raizKit, 'catalogo/catalog.json'),
    agentes: path.join(raizKit, '.claude/agents'),
    wiki: path.join(raizKit, 'wiki'),
    memoria: path.join(raizKit, 'memory'),
  };

  const lerJson = (p, padrao) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return padrao; } };
  const mtime = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };

  /* ───────── elenco ───────── */
  let cacheElenco = { m: -1, v: null };
  function elenco() {
    const m = mtime(ARQ.elenco);
    if (m !== cacheElenco.m) cacheElenco = { m, v: lerJson(ARQ.elenco, { setores: [], agentes: [] }) };
    return cacheElenco.v;
  }
  const config = () => lerJson(ARQ.config, {});

  /* ───────── eventos (gancho + avisos do próprio servidor) ───────── */
  const sinteticos = [];
  let ultimoElenco = mtime(ARQ.elenco);
  function vigiarElenco() {
    const m = mtime(ARQ.elenco);
    if (m && m !== ultimoElenco) {
      ultimoElenco = m;
      // a cena relê /estado quando vê um destes: setor ou agente novo aparece sem recarregar a página
      sinteticos.push({ id: Date.now(), tipo: 'setor.criado', agente_chave: null, setor_chave: null,
        texto: 'O elenco do escritório mudou: setores e agentes atualizados.', dados: {}, criado_em: new Date().toISOString() });
    }
  }

  function eventos() {
    vigiarElenco();
    const el = elenco();
    const setorDe = Object.fromEntries((el.agentes || []).map((a) => [a.chave, a.setor]));
    const nomeDe = Object.fromEntries((el.agentes || []).map((a) => [a.chave, a.nome]));
    let linhas = [];
    try { linhas = fs.readFileSync(ARQ.eventos, 'utf8').split('\n').filter((l) => l.trim()); } catch { /* sem eventos ainda */ }
    const lista = [];
    for (const l of linhas) {
      try {
        const e = JSON.parse(l);
        if (typeof e.id !== 'number') continue;
        if (!e.setor_chave && e.agente_chave) e.setor_chave = setorDe[e.agente_chave] ?? null;
        // o gancho só conhece a chave do agente: no balão e no Registro aparece o nome da pessoa
        const p = e.agente_chave ? nomeDe[e.agente_chave] : null;
        if (p && typeof e.texto === 'string' && e.texto.startsWith(e.agente_chave + ' ')) e.texto = p + e.texto.slice(e.agente_chave.length);
        e.dados = e.dados || {};
        lista.push(e);
      } catch { /* linha torta: ignora */ }
    }
    return lista.concat(sinteticos).sort((a, b) => a.id - b.id);
  }

  /** quem está no meio de um trabalho: começou e ainda não terminou (no máximo 30 min atrás). */
  function emTrabalho(lista) {
    const agora = Date.now();
    const vivo = new Map();
    for (const e of lista) {
      if (e.tipo !== 'claude.subagente' || !e.agente_chave) continue;
      const fim = e.dados.fim === true || e.dados.fase === 'fim';
      if (fim) vivo.delete(e.agente_chave);
      else if (agora - Date.parse(e.criado_em) < 30 * 60 * 1000) vivo.set(e.agente_chave, e);
    }
    return vivo;
  }

  /* ───────── memória: wiki + memory → lista e grafo ───────── */
  let cacheMem = { assinatura: '', v: null };
  function arquivosMd(dir, base = dir) {
    const out = [];
    let nomes = [];
    try { nomes = fs.readdirSync(dir); } catch { return out; }
    for (const n of nomes) {
      const p = path.join(dir, n);
      const st = fs.statSync(p);
      if (st.isDirectory()) out.push(...arquivosMd(p, base));
      // no Windows o caminho relativo vem com barra invertida: a chave é sempre com barra normal (wiki/pasta/arquivo.md)
      else if (n.endsWith('.md') && n !== 'MEMORY.md') out.push({ rel: path.relative(base, p).split(path.sep).join('/'), abs: p, m: st.mtimeMs });
    }
    return out;
  }
  function frente(texto) {
    // aceita fim de linha do Windows (CRLF): sem isso o cabeçalho de um .md salvo com CRLF vaza para o corpo
    const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    const o = {};
    if (m) for (const l of m[1].split(/\r?\n/)) { const x = l.match(/^\s*(\w+):\s*(.*)$/); if (x) o[x[1]] = x[2].replace(/^["']|["']$/g, ''); }
    return { meta: o, corpo: m ? texto.slice(m[0].length) : texto };
  }

  // qual setor cuida de cada memória da casa, pelo nome do arquivo (a primeira regra que casa vence).
  // Só vale para memória que nenhuma ficha de agente cita. O que não casa com regra nenhuma fica sem elo
  // de agente, pendurado direto na empresa: não existe setor padrão.
  const REGRAS_SETOR = [
    [/video|reel|render|tela-verde|som/, 'video'],
    [/carrosse(?:l|is)|capa|arte|identidade|catalogo|apresentacao/, 'criacao'],
    [/texto|legenda|copy/, 'copy'],
    [/pesquisa|virais|onde-baixar/, 'pesquisa'],
    [/sistema|molde|deploy|seguranca|fabrica/, 'fabrica'],
    [/escritorio|memoria|setor|equipe/, 'rh'],
  ];

  function memoria() {
    const el = elenco();
    const cat = lerJson(ARQ.catalogo, { agents: [] }).agents || [];
    const arqsAg = (() => { try { return fs.readdirSync(ARQ.agentes).filter((f) => f.endsWith('.md')); } catch { return []; } })();
    const wiki = arquivosMd(ARQ.wiki).map((f) => ({ ...f, fonte: 'wiki', rel: `wiki/${f.rel}` }));
    const mem = arquivosMd(ARQ.memoria).map((f) => ({ ...f, fonte: 'memory', rel: `memory/${f.rel}` }));
    const todos = [...wiki, ...mem].sort((a, b) => a.rel.localeCompare(b.rel));
    const assinatura = [mtime(ARQ.elenco), mtime(ARQ.catalogo), ...arqsAg.map((f) => mtime(path.join(ARQ.agentes, f))), ...todos.map((f) => f.m)].join(',');
    if (assinatura === cacheMem.assinatura) return cacheMem.v;

    const lista = todos.map((f, i) => {
      const { meta, corpo } = frente(fs.readFileSync(f.abs, 'utf8'));
      const titulo = meta.description && f.fonte === 'memory'
        ? meta.description.replace(/^["']|["']$/g, '')
        : (corpo.match(/^#\s+(.+)$/m)?.[1] || meta.name || path.basename(f.rel, '.md'));
      const tipoMeta = meta.type || '';
      const tipo = tipoMeta === 'feedback' || /\/fabrica\/fidelidade|lei/i.test(f.rel) ? 'instrucao'
        : /aprendizados\/|incidente|armadilha/.test(f.rel) ? 'aprendizado' : 'fato';
      return {
        id: i + 1, escopo: 'empresa', alvo_chave: null, tipo,
        titulo: titulo.slice(0, 160), texto: corpo.trim().slice(0, 6000),
        origem: 'sistema', autor: f.rel, ativo: true, criado_em: new Date(f.m).toISOString(),
        _rel: f.rel, _slug: path.basename(f.rel, '.md'), _fonte: f.fonte,
      };
    });
    const porRel = Object.fromEntries(lista.map((m) => [m._rel, m]));
    const porSlug = Object.fromEntries(lista.filter((m) => m._fonte === 'memory').map((m) => [m._slug, m]));

    // quem lê o quê: wiki[] do catálogo + citações de wiki/... e memory/... dentro do .md do agente
    const leituras = new Map();
    const ler = (ag, m) => { if (!m) return; if (!leituras.has(ag)) leituras.set(ag, new Set()); leituras.get(ag).add(m.id); };
    for (const c of cat) for (const w of c.wiki || []) ler(c.key, porRel[`wiki/${w}`]);
    for (const f of arqsAg) {
      const chave = f.replace(/\.md$/, '');
      const t = fs.readFileSync(path.join(ARQ.agentes, f), 'utf8');
      for (const x of t.matchAll(/\b(wiki\/[A-Za-z0-9_./-]+\.md|memory\/[A-Za-z0-9_.-]+\.md)/g)) ler(chave, porRel[x[1]]);
      for (const x of t.matchAll(/\[\[([a-z0-9-]+)\]\]/g)) ler(chave, porSlug[x[1]]);
    }
    // memória da casa sem leitor explícito: vai para o líder do setor que a regra do nome indica
    const lider = Object.fromEntries((el.setores || []).map((s) => [s.chave, s.lider_chave]));
    const lidas = new Set([...leituras.values()].flatMap((s) => [...s]));
    for (const m of lista) {
      if (lidas.has(m.id) || m._fonte !== 'memory') continue;
      const regra = REGRAS_SETOR.find(([re]) => re.test(m._slug));
      const setor = regra ? regra[1] : null;
      if (setor && lider[setor]) { ler(lider[setor], m); m.escopo = 'setor'; m.alvo_chave = setor; }
    }

    // grafo no formato do contrato: empresa → setores → agentes → memórias
    const nos = []; const elos = [];
    const agentes = (el.agentes || []);
    const setoresComGente = (el.setores || []).filter((s) => agentes.some((a) => a.setor === s.chave));
    const leitores = new Map();
    for (const [ag, ids] of leituras) for (const id of ids) leitores.set(id, (leitores.get(id) || 0) + 1);
    nos.push({ id: 'empresa', tipo: 'empresa', rotulo: config().nome || 'Meu Escritório', peso: lista.length });
    for (const s of setoresComGente) {
      nos.push({ id: `setor:${s.chave}`, tipo: 'setor', rotulo: s.nome, cor: s.cor, peso: agentes.filter((a) => a.setor === s.chave).length });
      elos.push({ de: 'empresa', para: `setor:${s.chave}`, tipo: 'tem' });
    }
    const corSetor = Object.fromEntries((el.setores || []).map((s) => [s.chave, s.cor]));
    for (const a of agentes) {
      nos.push({ id: `agente:${a.chave}`, tipo: 'agente', rotulo: a.nome, cor: corSetor[a.setor], peso: leituras.get(a.chave)?.size || 0 });
      elos.push({ de: `setor:${a.setor}`, para: `agente:${a.chave}`, tipo: 'compoe' });
    }
    for (const m of lista) {
      nos.push({ id: `memoria:${m.id}`, tipo: 'memoria', rotulo: m.titulo.slice(0, 48), peso: leitores.get(m.id) || 0 });
      if (!leitores.get(m.id)) elos.push({ de: 'empresa', para: `memoria:${m.id}`, tipo: 'sabe' });
    }
    for (const [ag, ids] of leituras) {
      if (!agentes.some((a) => a.chave === ag)) continue;
      for (const id of ids) elos.push({ de: `agente:${ag}`, para: `memoria:${id}`, tipo: 'le' });
    }

    const limpa = (m) => { const { _rel, _slug, _fonte, ...r } = m; return r; };
    const v = { lista: lista.map(limpa), grafo: { nos, elos }, leituras, porId: Object.fromEntries(lista.map((m) => [m.id, limpa(m)])) };
    cacheMem = { assinatura, v };
    return v;
  }

  /* ───────── montagem das respostas ───────── */
  const CONVIVENCIA = { tema: 'sem-tema', banner: '', hora: '18:00', ativa: false, participantes: [] };

  function motor(lista) {
    const ultimo = [...lista].reverse().find((e) => e.tipo === 'claude.subagente');
    return { online: true, ultimo_contato: ultimo?.criado_em ?? null, host: 'Claude Code (local)', versao: 'kit',
      executando: emTrabalho(lista).size, pendentes: 0, configurado: true };
  }

  function estado() {
    const el = elenco();
    const lista = eventos();
    const vivos = emTrabalho(lista);
    const setores = (el.setores || []).map((s) => ({
      chave: s.chave, nome: s.nome, descricao: s.descricao, tipo: s.tipo === 'sala' ? 'sala' : 'setor',
      especial: s.especial ?? null, arte: s.arte ?? null, cor: s.cor, tamanho: ['p', 'g'].includes(s.tamanho) ? s.tamanho : 'm',
      ordem: s.ordem ?? 100, lider_chave: s.lider_chave ?? null, ativo: true, origem: 'semente',
    }));
    const agentes = (el.agentes || []).map((a) => {
      const v = vivos.get(a.chave);
      return {
        chave: a.chave, setor_chave: a.setor, nome: a.nome, cargo: a.cargo, lider: a.lider === true,
        chefe_chave: a.chefe ?? null, perfil: a.perfil ?? 'pensador', modelo: a.modelo ?? 'sonnet',
        genero: a.genero === 'f' ? 'f' : 'm', arte: a.arte ?? null, origem: a.origem === 'rh' ? 'rh' : 'semente', status: 'ativo',
        frases: a.frases ?? [], estado: v ? 'trabalhando' : 'livre', atividade: v ? v.texto : null, demanda_id: null,
      };
    });
    const mem = memoria();
    return {
      nome: config().nome || 'Escritório',
      ator: { tipo: 'dono', nome: config().dono || 'Dono', email: 'dono@local.invalid' },
      ligado: true, motor: motor(lista), setores, agentes, reuniao: null, convivencia: CONVIVENCIA,
      contadores: { demandas_abertas: 0, rotinas_ativas: 0, arquivos: 0, projetos: 0, integracoes: 0, pessoas: 0, nao_lidas: 0, melhorias: 0 },
      cursor: lista.length ? lista[lista.length - 1].id : 0,
      agora: new Date().toISOString(),
      _memorias: mem.lista.length,
    };
  }

  function ficha(chave) {
    const el = elenco();
    const a = (el.agentes || []).find((x) => x.chave === chave);
    if (!a) return null;
    const base = estado().agentes.find((x) => x.chave === chave);
    let instrucoes = '';
    try { instrucoes = frente(fs.readFileSync(path.join(ARQ.agentes, `${chave}.md`), 'utf8')).corpo.trim(); } catch { /* sem ficha */ }
    const chefe = a.chefe ? (el.agentes || []).find((x) => x.chave === a.chefe) : null;
    const mem = memoria();
    const minhas = [...(mem.leituras.get(chave) || [])].map((id) => mem.porId[id]).filter(Boolean);
    const registro = eventos().filter((e) => e.agente_chave === chave).slice(-30).reverse();
    return {
      ...base, personalidade: a.personalidade ?? '', bio: a.bio ?? '', o_que_faz: a.o_que_faz ?? '', instrucoes,
      habilidades: a.habilidades ?? [], agente_claude: a.agente_claude ?? (chave === 'diretor' ? null : chave),
      setor_nome: (el.setores || []).find((s) => s.chave === a.setor)?.nome ?? a.setor,
      chefe_nome: chefe?.nome ?? null,
      subordinados: (el.agentes || []).filter((x) => x.chefe === chave).map((x) => ({ chave: x.chave, nome: x.nome, cargo: x.cargo })),
      memorias: minhas, registro, demandas: [],
      contadores: { memorias: minhas.length, demandas_abertas: 0, demandas_concluidas: 0, mensagens: 0 },
      conversa_id: null,
    };
  }

  function responder(metodo, caminho, q) {
    if (metodo === 'GET') {
      if (caminho === '/estado') { const e = estado(); delete e._memorias; return e; }
      if (caminho === '/pulso') {
        const desde = Number(q.get('desde') ?? 0);
        const lista = eventos();
        return { cursor: lista.length ? lista[lista.length - 1].id : 0, eventos: lista.filter((e) => e.id > desde).slice(0, 200),
          motor: motor(lista), reuniao: null, convivencia: CONVIVENCIA, nao_lidas: 0, recarregar: false };
      }
      if (caminho === '/registro') {
        const ag = q.get('agente'); const st = q.get('setor');
        return eventos().filter((e) => (!ag || e.agente_chave === ag) && (!st || e.setor_chave === st))
          .slice(-Number(q.get('limite') ?? 100)).reverse();
      }
      if (caminho.startsWith('/agentes/')) {
        const f = ficha(decodeURIComponent(caminho.slice('/agentes/'.length)));
        if (!f) throw Object.assign(new Error('Agente não encontrado.'), { status: 404 });
        return f;
      }
      if (caminho === '/memorias/grafo') return memoria().grafo;
      if (caminho === '/memorias/melhorias') return [];
      if (caminho === '/memorias') {
        const { lista } = memoria();
        const busca = (q.get('busca') || '').toLowerCase();
        return lista.filter((m) => (!q.get('escopo') || m.escopo === q.get('escopo')) && (!q.get('alvo') || m.alvo_chave === q.get('alvo'))
          && (!q.get('tipo') || m.tipo === q.get('tipo')) && (!busca || (m.titulo + ' ' + m.texto).toLowerCase().includes(busca)));
      }
      if (caminho === '/interruptor') return { ligado: true };
      if (caminho === '/convivencia') return CONVIVENCIA;
      if (/^\/(demandas|arquivos|reunioes|projetos)\/\d+/.test(caminho)) throw Object.assign(new Error('Não encontrado.'), { status: 404 });
      return [];
    }
    if (metodo === 'POST' && caminho === '/conversas/abrir') {
      return { conversa: { id: 1, canal: 'diretor', alvo_chave: null, titulo: 'Conversa', reuniao_id: null, ultima: null, nao_lidas: 0 }, mensagens: [] };
    }
    throw Object.assign(new Error('No kit local o escritório só mostra: peça o trabalho ao Claude Code no terminal e acompanhe aqui.'), { status: 400 });
  }

  /** middleware connect: /api/escritorio/* */
  return function middleware(req, res, next) {
    const url = req.url || '';
    if (!url.startsWith('/api/escritorio/')) return next();
    const [cru, consulta = ''] = url.slice('/api/escritorio'.length).split('?');
    const enviar = (status, corpo) => {
      res.statusCode = status;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.end(JSON.stringify(corpo));
    };
    const tratar = (corpo) => {
      try { enviar(200, responder(req.method || 'GET', cru, new URLSearchParams(consulta), corpo)); }
      catch (e) { enviar(e.status || 500, { message: e.message || 'Erro no servidor local.' }); }
    };
    if (req.method === 'GET') return tratar(null);
    let bruto = '';
    req.on('data', (d) => { bruto += d; if (bruto.length > 1e6) req.destroy(); });
    req.on('end', () => { let c = null; try { c = JSON.parse(bruto || 'null'); } catch { /* corpo vazio */ } tratar(c); });
  };
}
