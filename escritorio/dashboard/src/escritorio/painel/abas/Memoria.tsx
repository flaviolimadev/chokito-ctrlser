/**
 * Aba Memória: a mega memória da empresa.
 * Grafo (quem sabe o quê), busca, fatos da empresa, melhorias que os agentes sugerem e a Convivência,
 * que é onde os ociosos trocam aprendizado. Tudo vem da API: sem dado, a tela explica como a memória cresce.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api';
import { SO_LEITURA } from '../../casa';
import type { GrafoMemoria, Memoria } from '../../contrato';
import { acoes, inscreverEventos, useAgentes, useEstado, useSetores } from '../../loja';
import { IconeCheck, IconeMais } from '../../ui/icones';
import { Abas, AreaTexto, Botao, Campo, Carregando, Etiqueta, Falha, Kicker, Modal, Vazio } from '../../ui/kit';
import { SecaoConvivencia } from './memoriaConvivencia';
import { Grafo, LIMITE_NOS, limitar } from './memoriaGrafo';
import type { NoGrafo } from './memoriaGrafo';
import './memoria.css';
import { FUSO } from '../../fuso';

type Sub = 'grafo' | 'busca' | 'empresa' | 'melhorias' | 'convivencia';

const FORMATO_DATA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: FUSO });
function quando(texto: string): string {
  const d = new Date(texto);
  return Number.isNaN(d.getTime()) ? 'sem dado' : FORMATO_DATA.format(d);
}
const msg = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

const TIPO: Record<Memoria['tipo'], string> = { instrucao: 'Instrução', aprendizado: 'Aprendizado', fato: 'Fato', melhoria: 'Melhoria' };
const ORIGEM: Record<Memoria['origem'], string> = { dono: 'dono', conversa: 'conversa', reuniao: 'reunião', convivencia: 'convivência', execucao: 'execução', sistema: 'sistema' };

/** Busca uma lista e refaz quando chega memória nova. dados null = carregando. */
function useLista<T>(buscar: () => Promise<T>): { dados: T | null; erro: string | null; recarregar: () => void } {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const pedido = useRef(0);
  const recarregar = useCallback(() => {
    // só a resposta do pedido mais novo vale: evita uma busca antiga pisar na atual
    const meu = ++pedido.current;
    setErro(null);
    buscar().then((d) => { if (meu === pedido.current) setDados(d); })
      .catch((e) => { if (meu === pedido.current) setErro(msg(e, 'Não foi possível carregar.')); });
  }, [buscar]);
  useEffect(() => {
    // pergunta nova: some com a resposta antiga para a tela não mostrar resultado de outra busca
    setDados(null);
    recarregar();
    const sair = inscreverEventos((ev) => { if (ev.tipo === 'memoria.registrada' || ev.tipo === 'convivencia.fim') recarregar(); });
    return () => { pedido.current++; sair(); };
  }, [recarregar]);
  return { dados, erro, recarregar };
}

/** De quem é a memória, com nome de gente em vez de chave. */
function useDono(): (m: Memoria) => string {
  const agentes = useAgentes();
  const setores = useSetores();
  return useCallback((m: Memoria) => {
    if (m.escopo === 'empresa') return 'Empresa';
    if (m.escopo === 'setor') return setores.find((s) => s.chave === m.alvo_chave)?.nome ?? m.alvo_chave ?? 'sem dado';
    return agentes.find((a) => a.chave === m.alvo_chave)?.nome ?? m.alvo_chave ?? 'sem dado';
  }, [agentes, setores]);
}

function LinhaMemoria({ m, dono, children }: { m: Memoria; dono: string; children?: React.ReactNode }) {
  return (
    <article className={m.tipo === 'melhoria' ? 'evm-memoria melhoria' : 'evm-memoria'}>
      <div className="evm-fila">
        <Etiqueta tom={m.tipo === 'melhoria' ? 'acento' : 'neutro'}>{TIPO[m.tipo] ?? m.tipo}</Etiqueta>
        <span className="evm-meta">{dono} · origem {ORIGEM[m.origem] ?? m.origem}{m.autor ? ` · por ${m.autor}` : ''} · {quando(m.criado_em)}</span>
      </div>
      {m.titulo ? <span className="titulo">{m.titulo}</span> : null}
      <p className="evm-forte">{m.texto}</p>
      {children}
    </article>
  );
}

/* ───────── grafo ───────── */

function AbaGrafo() {
  const { dados, erro, recarregar } = useLista<GrafoMemoria>(api.memorias.grafo);
  const corte = useMemo(() => (dados ? limitar(dados) : null), [dados]);
  const [aberta, setAberta] = useState<{ rotulo: string; memoria: Memoria | null; estado: 'carregando' | 'ok' | 'erro' } | null>(null);
  const donoDe = useDono();

  const clicar = useCallback((no: NoGrafo) => {
    const [tipo, ...resto] = no.id.split(':');
    const chave = resto.join(':');
    if (no.tipo === 'agente' && chave) { acoes.selecionar({ tipo: 'agente', chave }); return; }
    if (no.tipo === 'setor' && chave) { acoes.selecionar({ tipo: 'setor', chave }); return; }
    if (no.tipo !== 'memoria' || tipo !== 'memoria') return;
    // o grafo só traz o rótulo (48 letras). O texto inteiro vem da lista de memórias.
    setAberta({ rotulo: no.rotulo, memoria: null, estado: 'carregando' });
    // procura primeiro pelo rótulo (acha memória antiga que não cabe na lista geral) e só depois na lista inteira
    const achar = (lista: Memoria[]) => lista.find((x) => String(x.id) === chave) ?? null;
    api.memorias.listar({ busca: no.rotulo }).then(async (porRotulo) => achar(porRotulo) ?? achar(await api.memorias.listar())).then((m) => {
      setAberta((a) => (a && a.rotulo === no.rotulo ? { rotulo: no.rotulo, memoria: m, estado: 'ok' } : a));
    }).catch(() => setAberta((a) => (a ? { ...a, estado: 'erro' } : a)));
  }, []);

  if (erro && !dados) return <Falha mensagem={erro} aoTentar={recarregar} />;
  if (!corte) return <Carregando texto="Montando o grafo da memória..." />;
  const { grafo, cortados } = corte;
  const memorias = grafo.nos.filter((n) => n.tipo === 'memoria').length;
  const agentes = grafo.nos.filter((n) => n.tipo === 'agente').length;
  const setores = grafo.nos.filter((n) => n.tipo === 'setor').length;

  return (
    <>
      {memorias === 0 ? (
        <Vazio titulo="A memória ainda está no começo"
          texto="Ela cresce sozinha conforme você ensina os agentes (na ficha de cada um, nas reuniões e nas conversas) e conforme eles trabalham e se encontram na Convivência. Cada aprendizado vira um ponto ligado a quem aprendeu."
          acao={SO_LEITURA ? undefined : <Botao pequeno variante="primario" onClick={() => acoes.abrirModal('convocar-reuniao', { tipo: 'sala-dono' })}>Ensinar na minha sala</Botao>} />
      ) : null}
      {grafo.nos.length > 1 ? (
        <>
          <div className="evm-legenda" aria-hidden="true">
            <span><i style={{ background: '#ec3013' }} /> Empresa</span>
            <span><i style={{ background: '#201e1d' }} /> Setor (quadrado, cor do setor) · {setores}</span>
            <span><i style={{ background: '#201e1d', borderRadius: '50%' }} /> Agente (círculo com contorno) · {agentes}</span>
            <span><i style={{ background: '#8a8686', borderRadius: '50%' }} /> Memória · {memorias}</span>
          </div>
          <Grafo grafo={grafo} aoClicar={clicar} />
          <p className="evm-meta">
            {grafo.nos.length} pontos e {grafo.elos.length} ligações. O tamanho de cada ponto é o peso (quanta memória ele carrega).
            {cortados > 0 ? ` O desenho mostra no máximo ${LIMITE_NOS} pontos: ${cortados} memórias ficaram de fora, use a busca para achá-las.` : ''}
          </p>
        </>
      ) : null}
      {aberta ? (
        <Modal titulo={aberta.memoria?.titulo || aberta.rotulo} kicker="Memória" aoFechar={() => setAberta(null)} acoes={<Botao onClick={() => setAberta(null)}>Fechar</Botao>}>
          {aberta.estado === 'carregando' ? <Carregando texto="Buscando o texto..." />
            : aberta.estado === 'erro' ? <Vazio erro titulo="Não foi possível abrir esta memória" texto="Tente de novo em instantes." />
            : aberta.memoria ? <LinhaMemoria m={aberta.memoria} dono={donoDe(aberta.memoria)} />
            : <Vazio titulo="Texto não encontrado" texto="O grafo mostra só o começo do texto e não foi possível achar o restante. Procure por uma palavra dela na aba Busca." />}
        </Modal>
      ) : null}
    </>
  );
}

/* ───────── busca ───────── */

function AbaBusca() {
  const [termo, setTermo] = useState('');
  const [busca, setBusca] = useState('');
  // espera o dono parar de digitar para não disparar um pedido por letra
  useEffect(() => { const t = window.setTimeout(() => setBusca(termo.trim()), 350); return () => window.clearTimeout(t); }, [termo]);
  const buscar = useCallback(() => (busca ? api.memorias.listar({ busca }) : Promise.resolve<Memoria[]>([])), [busca]);
  const { dados, erro, recarregar } = useLista(buscar);
  const donoDe = useDono();
  return (
    <>
      <Campo type="search" aria-label="Buscar em todas as memórias" placeholder="Buscar em todas as memórias (agentes, setores e empresa)" valor={termo} aoMudar={setTermo} />
      {!busca ? <Vazio titulo="Busque por palavra" texto="A busca olha o título e o texto de tudo que a empresa já aprendeu: instruções suas, aprendizados, fatos e melhorias." />
        : erro ? <Falha mensagem={erro} aoTentar={recarregar} />
        : !dados || termo.trim() !== busca ? <Carregando texto="Buscando..." />
        : !dados.length ? <Vazio titulo="Nada encontrado" texto={`Nenhuma memória combina com "${busca}". Tente outra palavra.`} />
        : (
          <>
            <span className="evm-meta">{dados.length} {dados.length === 1 ? 'memória encontrada' : 'memórias encontradas'}</span>
            <div className="evm-lista">
              {dados.map((m) => (
                <LinhaMemoria key={m.id} m={m} dono={donoDe(m)}>
                  {m.escopo === 'agente' && m.alvo_chave ? (
                    <div className="evm-acoes"><Botao pequeno variante="fantasma" onClick={() => acoes.selecionar({ tipo: 'agente', chave: m.alvo_chave as string })}>Abrir ficha</Botao></div>
                  ) : null}
                </LinhaMemoria>
              ))}
            </div>
          </>
        )}
    </>
  );
}

/* ───────── memória da empresa ───────── */

const buscarEmpresa = () => api.memorias.listar({ escopo: 'empresa' });

function AbaEmpresa({ dono }: { dono: boolean }) {
  const { dados, erro, recarregar } = useLista(buscarEmpresa);
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const donoDe = useDono();
  async function adicionar() {
    const t = texto.trim();
    if (!t) return;
    setSalvando(true);
    try { await api.memorias.criar({ escopo: 'empresa', tipo: 'fato', texto: t }); setTexto(''); recarregar(); acoes.avisar('Fato guardado na memória da empresa.'); }
    catch (e) { acoes.avisar(msg(e, 'Não foi possível guardar o fato.'), 'erro'); }
    finally { setSalvando(false); }
  }
  const fatos = dados?.filter((m) => m.tipo !== 'melhoria') ?? null;
  return (
    <>
      <p className="evm-texto">Fatos que o Diretor Geral e toda a equipe levam em conta em qualquer trabalho. Vale para a empresa inteira.</p>
      {dono ? (
        <div className="evm-form">
          <AreaTexto rotulo="Novo fato" placeholder="ex.: Nosso atendimento responde em até 2 horas no horário comercial." valor={texto} aoMudar={setTexto} rows={3} />
          <div className="evm-acoes"><Botao pequeno variante="primario" icone={<IconeMais tamanho={14} />} disabled={!texto.trim()} carregando={salvando} onClick={() => void adicionar()}>Adicionar fato</Botao></div>
        </div>
      ) : null}
      {erro && !fatos ? <Falha mensagem={erro} aoTentar={recarregar} />
        : !fatos ? <Carregando texto="Carregando a memória da empresa..." />
        : !fatos.length ? <Vazio titulo="Nenhum fato registrado" texto="Escreva acima o que toda a equipe precisa saber: regras da casa, tom de voz, prazos, o que nunca fazer." />
        : <div className="evm-lista">{fatos.map((m) => <LinhaMemoria key={m.id} m={m} dono={donoDe(m)} />)}</div>}
    </>
  );
}

/* ───────── melhorias sugeridas ───────── */

function AbaMelhorias({ dono }: { dono: boolean }) {
  const { dados, erro, recarregar } = useLista(api.memorias.melhorias);
  const [saindo, setSaindo] = useState<number | null>(null);
  const donoDe = useDono();
  async function dispensar(m: Memoria) {
    setSaindo(m.id);
    try { await api.memorias.editar(m.id, { ativo: false }); recarregar(); void acoes.recarregar(); acoes.avisar('Melhoria dispensada.'); }
    catch (e) { acoes.avisar(msg(e, 'Não foi possível dispensar.'), 'erro'); }
    finally { setSaindo(null); }
  }
  if (erro && !dados) return <Falha mensagem={erro} aoTentar={recarregar} />;
  if (!dados) return <Carregando texto="Carregando as melhorias..." />;
  if (!dados.length) return <Vazio titulo="Nenhuma melhoria sugerida" texto="As sugestões aparecem aqui depois das rodas de Convivência e das entregas, quando um agente percebe um jeito mais prático de fazer o próprio trabalho." />;
  return (
    <>
      <p className="evm-texto">Aprovar abre uma nova demanda com o texto da sugestão, para você revisar e enviar. Dispensar tira a sugestão da lista.</p>
      <div className="evm-lista">
        {dados.map((m) => (
          <article key={m.id} className="evm-memoria melhoria">
            <Kicker>Sugerida por {m.autor || donoDe(m)}</Kicker>
            <span className="evm-meta">{donoDe(m)} · {quando(m.criado_em)}</span>
            {m.titulo ? <span className="titulo">{m.titulo}</span> : null}
            <p className="evm-forte">{m.texto}</p>
            {dono ? (
              <div className="evm-acoes">
                <Botao pequeno variante="primario" icone={<IconeCheck tamanho={14} />}
                  onClick={() => acoes.abrirModal('nova-demanda', { descricao: `Melhoria aprovada pelo dono (sugerida por ${m.autor || donoDe(m)}): ${m.titulo ? `${m.titulo}. ` : ''}${m.texto}` })}>Aprovar</Botao>
                <Botao pequeno carregando={saindo === m.id} onClick={() => void dispensar(m)}>Dispensar</Botao>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </>
  );
}

/* ───────── aba ───────── */

export default function AbaMemoria() {
  const estado = useEstado();
  const [sub, setSub] = useState<Sub>('grafo');
  // nesta casa (SO_LEITURA) a memória só se lê por aqui: o que se aprende é gravado em memory/ pelo Claude Code
  const dono = !SO_LEITURA && estado?.ator.tipo === 'dono';
  const melhorias = estado?.contadores.melhorias ?? null;
  // melhorias e convivência dependem de rodas e de escrita que o servidor local não tem
  const abasDaCasa: { id: Sub; rotulo: string; contagem?: number | null }[] = SO_LEITURA ? [] : [
    { id: 'melhorias', rotulo: 'Melhorias', contagem: melhorias },
    { id: 'convivencia', rotulo: 'Convivência' },
  ];
  return (
    <div className="evk evm">
      <div>
        <Kicker>Mega memória</Kicker>
        <h2 className="evm-titulo">Memória</h2>
        <p className="evm-texto">Tudo que a empresa sabe: o que você ensinou, o que cada agente aprendeu e o que a equipe sugere melhorar.</p>
      </div>
      <Abas<Sub> ativa={sub} aoMudar={setSub} abas={[
        { id: 'grafo', rotulo: 'Grafo' },
        { id: 'busca', rotulo: 'Busca' },
        { id: 'empresa', rotulo: 'Empresa' },
        ...abasDaCasa,
      ]} />
      {sub === 'grafo' ? <AbaGrafo /> : sub === 'busca' ? <AbaBusca /> : sub === 'empresa' ? <AbaEmpresa dono={!!dono} />
        : sub === 'melhorias' ? (dono ? <AbaMelhorias dono /> : <Vazio titulo="Só o dono vê as melhorias" texto="As sugestões dos agentes passam pela aprovação do dono do escritório antes de virar demanda." />) : <SecaoConvivencia />}
    </div>
  );
}
