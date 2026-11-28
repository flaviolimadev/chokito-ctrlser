/**
 * Detalhe de uma demanda, dentro da aba (com voltar): o que foi pedido, a linha do tempo real,
 * a esteira entre setores (demandas filhas), a entrega e os arquivos. É aqui que o dono responde
 * a pergunta de um agente, comenta, troca o responsável ou cancela.
 */
import { useState } from 'react';
import { api } from '../../api';
import type { Arquivo, DemandaDetalhe as Detalhe } from '../../contrato';
import { acoes, useAgentes, useEstado, useSetores } from '../../loja';
import { IconePasta, IconeVoltar } from '../../ui/icones';
import { AreaTexto, Botao, Carregando, Confirmar, Etiqueta, Falha, Linha, Modal, Retrato, Selecao, Vazio } from '../../ui/kit';
import { ROTULO_ORIGEM, ROTULO_STATUS, TOM_STATUS, dataHora, tempoRelativo, textoDoErro, useLista } from './trabalho.util';

interface Aberto { arquivo: Arquivo; carregando: boolean; texto?: string; url?: string; erro?: string }

/** Abre o conteúdo de um arquivo da entrega sem sair da demanda. */
function VisorArquivo({ aberto, aoFechar }: { aberto: Aberto; aoFechar: () => void }) {
  const { arquivo, carregando, texto, url, erro } = aberto;
  return (
    <Modal titulo={arquivo.nome} kicker={arquivo.pasta || 'Arquivo'} aoFechar={aoFechar} largo>
      {carregando ? <Carregando texto="Abrindo arquivo..." /> : null}
      {erro ? <Falha mensagem={erro} /> : null}
      {texto !== undefined ? <pre className="evt-conteudo">{texto || 'Arquivo vazio.'}</pre> : null}
      {url && arquivo.tipo === 'imagem' ? <img className="evt-midia" src={url} alt={arquivo.nome} /> : null}
      {url && arquivo.tipo === 'video' ? <video className="evt-midia" src={url} controls /> : null}
      {url && arquivo.tipo === 'audio' ? <audio src={url} controls /> : null}
      {url ? <p><a href={url} target="_blank" rel="noreferrer">Abrir em outra aba</a></p> : null}
      {!carregando && !erro && texto === undefined && !url ? <Vazio titulo="Sem conteúdo" texto="O servidor não devolveu o conteúdo deste arquivo." /> : null}
    </Modal>
  );
}

export default function DemandaDetalhe({ id, aoVoltar, aoAbrir }: { id: number; aoVoltar: () => void; aoAbrir: (id: number) => void }) {
  const setores = useSetores();
  const agentes = useAgentes();
  const dono = useEstado()?.ator.tipo === 'dono';
  const { dados: d, carregando, erro, recarregar } = useLista<Detalhe>(() => api.demandas.detalhe(id), ['demanda.', 'arquivo.'], id);

  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [novoSetor, setNovoSetor] = useState('');
  const [novoAgente, setNovoAgente] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [aberto, setAberto] = useState<Aberto | null>(null);

  const voltar = <Botao className="evt-voltar" pequeno variante="fantasma" icone={<IconeVoltar />} onClick={aoVoltar}>Voltar para demandas</Botao>;

  if (!d) {
    return (
      <div className="evt">
        {voltar}
        {carregando ? <Carregando texto="Carregando demanda..." /> : <Falha mensagem={erro ?? 'Demanda não encontrada.'} aoTentar={recarregar} />}
      </div>
    );
  }

  const setor = setores.find((s) => s.chave === d.setor_chave) ?? null;
  const agente = agentes.find((a) => a.chave === d.agente_chave) ?? null;
  const eventos = [...d.eventos].sort((a, b) => a.id - b.id);
  // a pergunta é o último pedido de resposta que o agente registrou
  const pergunta = d.status === 'aguardando' ? [...eventos].reverse().find((e) => e.tipo === 'demanda.aguardando') ?? null : null;
  const encerrada = d.status === 'concluida' || d.status === 'cancelada';
  const candidatos = agentes.filter((a) => a.status === 'ativo' && (!novoSetor || a.setor_chave === novoSetor));

  async function comentar() {
    const t = texto.trim();
    if (!t) return;
    setEnviando(true);
    try {
      await api.demandas.comentar(d!.id, t);
      setTexto('');
      acoes.avisar(pergunta ? 'Resposta enviada. A demanda voltou para a fila.' : 'Comentário registrado.');
      recarregar();
    } catch (e) { acoes.avisar(textoDoErro(e), 'erro'); }
    setEnviando(false);
  }

  async function reatribuir() {
    if (!novoSetor && !novoAgente) return;
    setSalvando(true);
    try {
      await api.demandas.editar(d!.id, { setor_chave: novoSetor || undefined, agente_chave: novoAgente || undefined });
      setNovoSetor(''); setNovoAgente('');
      acoes.avisar('Demanda reatribuída.');
      recarregar();
    } catch (e) { acoes.avisar(textoDoErro(e), 'erro'); }
    setSalvando(false);
  }

  async function reenfileirar() {
    setSalvando(true);
    try { await api.demandas.editar(d!.id, { status: 'fila' }); acoes.avisar('Demanda de volta para a fila.'); recarregar(); }
    catch (e) { acoes.avisar(textoDoErro(e), 'erro'); }
    setSalvando(false);
  }

  async function abrirArquivo(arquivo: Arquivo) {
    setAberto({ arquivo, carregando: true });
    try {
      const c = await api.arquivos.conteudo(arquivo.id);
      setAberto((a) => (a?.arquivo.id === arquivo.id ? { arquivo, carregando: false, texto: c.texto, url: c.url } : a));
    } catch (e) {
      setAberto((a) => (a?.arquivo.id === arquivo.id ? { arquivo, carregando: false, erro: textoDoErro(e) } : a));
    }
  }

  return (
    <div className="evt">
      {voltar}
      <div>
        <div className="evt-fila">
          <Etiqueta tom={TOM_STATUS[d.status]}>{ROTULO_STATUS[d.status]}</Etiqueta>
          {setor ? <Etiqueta>{setor.nome}</Etiqueta> : <Etiqueta tom="contorno">Sem setor</Etiqueta>}
          <span className="evt-nota">Demanda {d.id}</span>
        </div>
        <h2 className="evt-titulo">{d.titulo}</h2>
      </div>

      {pergunta ? (
        <div className="evt-pergunta">
          <span className="evk-kicker">{agente ? `${agente.nome} precisa de uma resposta` : 'O agente precisa de uma resposta'}</span>
          {/* O texto do evento é cortado em 280 caracteres; a pergunta inteira fica no resultado enquanto ela espera. */}
          <span className="fala" style={{ whiteSpace: 'pre-wrap' }}>{d.resultado?.trim() || pergunta.texto}</span>
          <AreaTexto rotulo="Sua resposta" valor={texto} aoMudar={setTexto} rows={3} placeholder="Responda aqui. A demanda volta para a fila com a sua resposta." />
          <Botao variante="primario" carregando={enviando} disabled={!texto.trim()} onClick={comentar}>Responder e reenfileirar</Botao>
        </div>
      ) : null}

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Descrição</h3></div>
        <p className="evt-texto">{d.descricao || 'Sem descrição.'}</p>
        <Linha rotulo="Responsável" valor={agente ? <span className="evt-fila"><Retrato arte={agente.arte} nome={agente.nome} tamanho={22} />{agente.nome}</span> : d.agente_chave} />
        <Linha rotulo="Origem" valor={ROTULO_ORIGEM[d.origem] ?? d.origem} />
        <Linha rotulo="Pedida por" valor={d.solicitante_nome} />
        <Linha rotulo="Criada" valor={dataHora(d.criado_em)} />
        <Linha rotulo="Iniciada" valor={dataHora(d.iniciado_em)} />
        <Linha rotulo="Concluída" valor={dataHora(d.concluido_em)} />
        {d.pai_id ? <Botao pequeno onClick={() => aoAbrir(d.pai_id!)}>Abrir a demanda de origem ({d.pai_id})</Botao> : null}
      </section>

      {d.resultado ? (
        <section className="evt-secao">
          <div className="evt-secao-topo"><h3>Entrega</h3></div>
          <div className="evt-entrega">{d.resultado}</div>
        </section>
      ) : null}

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Arquivos</h3><span className="conta">{d.arquivos.length}</span></div>
        {d.arquivos.length === 0 ? <span className="evt-secao-vazia">Nenhum arquivo entregue nesta demanda.</span> : (
          <div className="evt-lista">
            {d.arquivos.map((a) => (
              <button type="button" className="evt-item" key={a.id} onClick={() => abrirArquivo(a)}>
                <span className="titulo">{a.nome}</span>
                <span className="evt-meta"><IconePasta tamanho={14} /><span>{a.pasta || 'Geral'}</span><span className="fim">{tempoRelativo(a.criado_em) ?? 'sem dado'}</span></span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Esteira entre setores</h3><span className="conta">{d.filhas.length}</span></div>
        {d.filhas.length === 0 ? <span className="evt-secao-vazia">Esta demanda não foi repassada para outro setor.</span> : (
          <div className="evt-lista">
            {d.filhas.map((f) => (
              <button type="button" className="evt-item" key={f.id} onClick={() => aoAbrir(f.id)}>
                <span className="titulo">{f.titulo}</span>
                <span className="evt-meta">
                  <Etiqueta tom={TOM_STATUS[f.status]}>{ROTULO_STATUS[f.status]}</Etiqueta>
                  <span>{setores.find((s) => s.chave === f.setor_chave)?.nome ?? 'Sem setor'}</span>
                  <span>{agentes.find((a) => a.chave === f.agente_chave)?.nome ?? 'Sem responsável'}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Linha do tempo</h3><span className="conta">{eventos.length}</span></div>
        {eventos.length === 0 ? <span className="evt-secao-vazia">Nenhum evento registrado ainda.</span> : (
          <ol className="evt-tempo">
            {eventos.map((e) => (
              <li key={e.id} className={e.tipo === 'demanda.concluida' || e.tipo === 'demanda.aguardando' || e.tipo === 'demanda.falhou' ? 'destaque' : undefined}>
                {e.texto}
                <span className="quando">{dataHora(e.criado_em) ?? 'sem dado'}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {!pergunta ? (
        <section className="evt-secao">
          <div className="evt-secao-topo"><h3>Comentar</h3></div>
          <AreaTexto valor={texto} aoMudar={setTexto} rows={3} placeholder="Deixe uma orientação para quem está cuidando desta demanda." />
          <Botao carregando={enviando} disabled={!texto.trim()} onClick={comentar}>Enviar comentário</Botao>
        </section>
      ) : null}

      {dono && !encerrada ? (
        <section className="evt-secao">
          <div className="evt-secao-topo"><h3>Reatribuir</h3></div>
          <div className="evt-dupla">
            <Selecao rotulo="Setor" valor={novoSetor} aoMudar={(v) => { setNovoSetor(v); setNovoAgente(''); }} vazio="Manter o setor" opcoes={setores.filter((s) => s.ativo && s.tipo === 'setor').map((s) => ({ valor: s.chave, rotulo: s.nome }))} />
            <Selecao rotulo="Responsável" valor={novoAgente} aoMudar={setNovoAgente} vazio={novoSetor ? 'Alguém livre do setor' : 'Manter o responsável'} opcoes={candidatos.map((a) => ({ valor: a.chave, rotulo: `${a.nome} · ${a.cargo}` }))} />
          </div>
          <div className="evt-acoes">
            <Botao carregando={salvando} disabled={!novoSetor && !novoAgente} onClick={reatribuir}>Reatribuir</Botao>
            {d.status === 'falhou' ? <Botao carregando={salvando} onClick={reenfileirar}>Tentar de novo</Botao> : <span />}
            <Botao className="inteiro" variante="perigo" onClick={() => setCancelando(true)}>Cancelar demanda</Botao>
          </div>
        </section>
      ) : null}

      {cancelando ? (
        <Confirmar
          perigo titulo="Cancelar esta demanda?" texto="O trabalho em andamento é interrompido e a demanda sai da fila."
          rotuloConfirmar="Cancelar demanda" rotuloCancelar="Manter"
          aoCancelar={() => setCancelando(false)}
          aoConfirmar={async () => { await api.demandas.editar(d.id, { status: 'cancelada' }); setCancelando(false); acoes.avisar('Demanda cancelada.'); recarregar(); }}
        />
      ) : null}
      {aberto ? <VisorArquivo aberto={aberto} aoFechar={() => setAberto(null)} /> : null}
    </div>
  );
}
