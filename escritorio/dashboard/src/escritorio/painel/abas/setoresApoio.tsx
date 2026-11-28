/**
 * Apoio da aba Setores: rótulos, datas e os dois blocos que o detalhe do setor e a ficha do agente
 * repetem (demandas e memória). Fica em um arquivo só para as duas telas falarem a mesma língua.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../../api';
import type { Demanda, EscopoMemoria, EstadoAgente, Memoria, StatusDemanda, TipoMemoria } from '../../contrato';
import { acoes } from '../../loja';
import { AreaTexto, Botao, Campo, Carregando, Confirmar, Etiqueta, Falha, Modal, Vazio, type TomEtiqueta } from '../../ui/kit';
import { FUSO } from '../../fuso';

export const ESTADO: Record<EstadoAgente, { rotulo: string; tom: TomEtiqueta }> = {
  livre: { rotulo: 'Livre', tom: 'neutro' },
  trabalhando: { rotulo: 'Trabalhando', tom: 'cheio' },
  conversando: { rotulo: 'Conversando', tom: 'ok' },
  reuniao: { rotulo: 'Em reunião', tom: 'acento' },
  convivencia: { rotulo: 'Na convivência', tom: 'alerta' },
};

export const STATUS: Record<StatusDemanda, { rotulo: string; tom: TomEtiqueta }> = {
  nova: { rotulo: 'Nova', tom: 'neutro' },
  triagem: { rotulo: 'Triagem', tom: 'contorno' },
  fila: { rotulo: 'Na fila', tom: 'neutro' },
  andamento: { rotulo: 'Em andamento', tom: 'cheio' },
  aguardando: { rotulo: 'Aguardando', tom: 'alerta' },
  concluida: { rotulo: 'Concluída', tom: 'ok' },
  falhou: { rotulo: 'Falhou', tom: 'acento' },
  cancelada: { rotulo: 'Cancelada', tom: 'neutro' },
};

/** demanda que ainda pede atenção de alguém. */
export function aberta(d: Demanda): boolean {
  return d.status !== 'concluida' && d.status !== 'falhou' && d.status !== 'cancelada';
}

export function quando(iso: string | null | undefined): string {
  if (!iso) return 'sem dado';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'sem dado';
  return d.toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function mensagem(e: unknown): string {
  return e instanceof Error ? e.message : 'Não foi possível concluir.';
}

/**
 * Carrega uma lista da API e guarda os três estados obrigatórios (carregando, erro, dados).
 * A recarga silenciosa (por evento) não pisca o "carregando": troca os dados quando chegam.
 */
export function useLista<T>(buscar: () => Promise<T>, deps: unknown[]): { dados: T | null; erro: string | null; carregando: boolean; recarregar: () => void } {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  // resposta atrasada de um alvo antigo não pode sobrescrever a do alvo atual
  const pedido = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const funcao = useCallback(buscar, deps);
  const carregar = useCallback((silencioso: boolean) => {
    const meu = ++pedido.current;
    if (!silencioso) { setCarregando(true); setErro(null); }
    funcao().then(
      (r) => { if (meu === pedido.current) { setDados(r); setErro(null); setCarregando(false); } },
      (e) => { if (meu === pedido.current) { if (!silencioso) setErro(mensagem(e)); setCarregando(false); } },
    );
  }, [funcao]);
  useEffect(() => { setDados(null); carregar(false); return () => { pedido.current++; }; }, [carregar]);
  const recarregar = useCallback(() => carregar(dados !== null), [carregar, dados]);
  return { dados, erro, carregando, recarregar };
}

export function Secao({ titulo, nota, children }: { titulo: ReactNode; nota?: ReactNode; children: ReactNode }) {
  return (
    <section className="evs-secao">
      <div className="evs-secao-topo"><h3>{titulo}</h3>{nota ? <span className="evs-nota">{nota}</span> : null}</div>
      {children}
    </section>
  );
}

/** Lista curta de demandas. O clique leva para a aba Demandas, que é dona do detalhe. */
export function ListaDemandas({ demandas, vazio }: { demandas: Demanda[]; vazio: string }) {
  if (!demandas.length) return <Vazio titulo="Nenhuma demanda" texto={vazio} />;
  return (
    <div className="evs-lista">
      {demandas.map((d) => (
        <div key={d.id} className="evs-item">
          <div className="evs-item-topo">
            <span className="nome">{d.titulo || `Demanda ${d.id}`}</span>
            <Etiqueta tom={STATUS[d.status]?.tom ?? 'neutro'}>{STATUS[d.status]?.rotulo ?? d.status}</Etiqueta>
          </div>
          <span className="evs-nota">#{d.id} · {quando(d.criado_em)}{d.solicitante_nome ? ` · pedida por ${d.solicitante_nome}` : ''}</span>
          {d.status === 'concluida' && d.resultado ? (
            <details><summary className="evs-nota">Ver entrega</summary><p className="evs-texto">{d.resultado}</p></details>
          ) : null}
        </div>
      ))}
      <Botao pequeno variante="fantasma" onClick={() => acoes.abrirAba('demandas')}>Abrir a aba Demandas</Botao>
    </div>
  );
}

const TIPOS: { tipo: TipoMemoria; rotulo: string }[] = [
  { tipo: 'instrucao', rotulo: 'Instruções do dono' },
  { tipo: 'aprendizado', rotulo: 'Aprendizados' },
  { tipo: 'fato', rotulo: 'Fatos' },
  { tipo: 'melhoria', rotulo: 'Melhorias sugeridas' },
];

interface BlocoMemoriaProps { escopo: EscopoMemoria; alvo: string; podeEditar: boolean; /** muda quando chega evento de memória do alvo. */ versao?: number; dica: string }

/** Memória de um agente ou de um setor: é aqui que o dono ensina. Listar, adicionar instrução, editar, desativar e apagar. */
export function BlocoMemoria({ escopo, alvo, podeEditar, versao = 0, dica }: BlocoMemoriaProps) {
  const { dados, erro, carregando, recarregar } = useLista(() => api.memorias.listar({ escopo, alvo }), [escopo, alvo]);
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState<Memoria | null>(null);
  const [apagando, setApagando] = useState<Memoria | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (versao > 0) recarregar(); }, [versao]);

  const rodar = async (acao: () => Promise<unknown>, ok: string) => {
    setSalvando(true);
    try { await acao(); acoes.avisar(ok); recarregar(); return true; } catch (e) { acoes.avisar(mensagem(e), 'erro'); return false; } finally { setSalvando(false); }
  };
  const adicionar = async () => {
    if (!texto.trim()) return;
    const feito = await rodar(() => api.memorias.criar({ escopo, alvo_chave: alvo, tipo: 'instrucao', titulo: titulo.trim() || undefined, texto: texto.trim() }), 'Instrução registrada na memória.');
    if (feito) { setTitulo(''); setTexto(''); }
  };
  const salvarEdicao = async () => {
    if (!editando || !editando.texto.trim()) return;
    const feito = await rodar(() => api.memorias.editar(editando.id, { titulo: editando.titulo.trim(), texto: editando.texto.trim() }), 'Memória atualizada.');
    if (feito) setEditando(null);
  };

  return (
    <>
      {podeEditar ? (
        <div className="evs-form">
          <Campo rotulo="Título (opcional)" valor={titulo} aoMudar={setTitulo} maxLength={120} />
          <AreaTexto rotulo="Nova instrução" dica={dica} valor={texto} aoMudar={setTexto} />
          <div className="evs-form-acoes"><Botao variante="primario" carregando={salvando} disabled={!texto.trim()} onClick={adicionar}>Adicionar instrução</Botao></div>
        </div>
      ) : null}

      {carregando && !dados ? <Carregando texto="Carregando a memória..." /> : null}
      {erro && !dados ? <Falha mensagem={erro} aoTentar={recarregar} /> : null}
      {dados && !dados.length ? <Vazio titulo="Memória vazia" texto={podeEditar ? 'Escreva a primeira instrução acima. Ela passa a valer no próximo trabalho.' : 'Nada foi ensinado aqui ainda.'} /> : null}

      {dados && dados.length ? TIPOS.map(({ tipo, rotulo }) => {
        const itens = dados.filter((m) => m.tipo === tipo);
        if (!itens.length) return null;
        return (
          <div key={tipo} className="evs-lista">
            <span className="evk-kicker neutro">{rotulo} · {itens.length}</span>
            {itens.map((m) => (
              <div key={m.id} className={m.ativo ? 'evs-item' : 'evs-item apagado'}>
                <div className="evs-item-topo">
                  <span className="nome">{m.titulo || 'Sem título'}</span>
                  {m.ativo ? null : <Etiqueta>Desativada</Etiqueta>}
                </div>
                <p className="evs-texto">{m.texto}</p>
                <span className="evs-nota">origem: {m.origem}{m.autor ? ` · ${m.autor}` : ''} · {quando(m.criado_em)}</span>
                {podeEditar ? (
                  <div className="evs-item-acoes">
                    <Botao pequeno onClick={() => setEditando({ ...m })}>Editar</Botao>
                    <Botao pequeno disabled={salvando} onClick={() => rodar(() => api.memorias.editar(m.id, { ativo: !m.ativo }), m.ativo ? 'Memória desativada.' : 'Memória reativada.')}>{m.ativo ? 'Desativar' : 'Reativar'}</Botao>
                    <Botao pequeno variante="perigo" onClick={() => setApagando(m)}>Apagar</Botao>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        );
      }) : null}

      {editando ? (
        <Modal kicker="Memória" titulo="Editar memória" aoFechar={() => setEditando(null)}
          acoes={<>
            <Botao variante="primario" carregando={salvando} disabled={!editando.texto.trim()} onClick={salvarEdicao}>Salvar</Botao>
            <Botao onClick={() => setEditando(null)}>Cancelar</Botao>
          </>}>
          <Campo rotulo="Título" valor={editando.titulo} aoMudar={(v) => setEditando({ ...editando, titulo: v })} maxLength={120} />
          <AreaTexto rotulo="Texto" valor={editando.texto} aoMudar={(v) => setEditando({ ...editando, texto: v })} autoFocus />
        </Modal>
      ) : null}

      {apagando ? (
        <Confirmar perigo titulo="Apagar esta memória?" texto="Ela some de vez. Para só parar de usar, prefira desativar." rotuloConfirmar="Apagar"
          aoCancelar={() => setApagando(null)}
          aoConfirmar={async () => { await api.memorias.remover(apagando.id); setApagando(null); acoes.avisar('Memória apagada.'); recarregar(); }} />
      ) : null}
    </>
  );
}
