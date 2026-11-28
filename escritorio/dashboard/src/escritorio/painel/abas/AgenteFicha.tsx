/**
 * Ficha do agente (o painel estilo The Sims). Tudo aqui vem de GET /agentes/:chave: as barras são
 * contagens reais, não humor inventado. O bloco Memória é onde o dono treina o agente.
 */
import { useEffect, useRef, useState } from 'react';
import { api, type EdicaoAgente } from '../../api';
import { SO_LEITURA } from '../../casa';
import type { AgenteFicha as Ficha, Modelo, Perfil } from '../../contrato';
import { acoes, inscreverEventos, useEstado, useSetores } from '../../loja';
import { IconeVoltar } from '../../ui/icones';
import { AreaTexto, Barra, Botao, Campo, Carregando, Cartao, Confirmar, Etiqueta, Falha, Kicker, Modal, Retrato, Selecao, Vazio } from '../../ui/kit';
import { BlocoMemoria, ESTADO, ListaDemandas, STATUS, Secao, aberta, mensagem, quando, useLista } from './setoresApoio';

/** o perfil decide as ferramentas que o motor libera para o agente (seção 5 do contrato). */
const PERFIL: Record<Perfil, { rotulo: string; ferramentas: string[] }> = {
  pensador: { rotulo: 'Pensador', ferramentas: ['Escritório', 'Leitura de arquivos'] },
  pesquisador: { rotulo: 'Pesquisador', ferramentas: ['Escritório', 'Leitura de arquivos', 'Busca na web'] },
  criador: { rotulo: 'Criador', ferramentas: ['Escritório', 'Leitura de arquivos', 'Busca na web', 'Criação de imagem e vídeo', 'Escrita de arquivos'] },
  executor: { rotulo: 'Executor', ferramentas: ['Ferramentas do próprio agente no Claude Code'] },
  diretor: { rotulo: 'Diretor', ferramentas: ['Escritório', 'Leitura de arquivos', 'Roteia, não executa'] },
};
const MODELO: Record<Modelo, string> = { haiku: 'Haiku (rápido)', sonnet: 'Sonnet (equilibrado)', opus: 'Opus (mais capaz)' };
const DIA = 24 * 60 * 60 * 1000;

function Editar({ ficha, aoFechar, aoSalvar }: { ficha: Ficha; aoFechar: () => void; aoSalvar: () => void }) {
  const [f, setF] = useState({
    nome: ficha.nome, cargo: ficha.cargo, personalidade: ficha.personalidade ?? '', o_que_faz: ficha.o_que_faz ?? '', bio: ficha.bio ?? '',
    instrucoes: ficha.instrucoes ?? '', habilidades: (ficha.habilidades ?? []).join(', '), perfil: ficha.perfil as string, modelo: ficha.modelo as string,
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const campo = (k: keyof typeof f) => (v: string) => setF((a) => ({ ...a, [k]: v }));
  const diretor = ficha.perfil === 'diretor';

  const salvar = async () => {
    if (!f.nome.trim() || !f.cargo.trim()) { setErro('Nome e cargo são obrigatórios.'); return; }
    setSalvando(true); setErro(null);
    const dados: EdicaoAgente = {
      nome: f.nome.trim(), cargo: f.cargo.trim(), personalidade: f.personalidade.trim(), o_que_faz: f.o_que_faz.trim(), bio: f.bio.trim(),
      instrucoes: f.instrucoes.trim(), habilidades: f.habilidades.split(',').map((h) => h.trim()).filter(Boolean),
      modelo: f.modelo as Modelo,
    };
    // o perfil do Diretor é o que o impede de executar: não se troca pela ficha
    if (!diretor) dados.perfil = f.perfil as Perfil;
    try { await api.agentes.editar(ficha.chave, dados); acoes.avisar('Ficha atualizada.'); aoSalvar(); } catch (e) { setErro(mensagem(e)); } finally { setSalvando(false); }
  };

  return (
    <Modal kicker="Funcionário" titulo={`Editar ${ficha.nome}`} aoFechar={aoFechar} largo
      acoes={<><Botao variante="primario" carregando={salvando} onClick={salvar}>Salvar ficha</Botao><Botao onClick={aoFechar} disabled={salvando}>Cancelar</Botao></>}>
      <Campo rotulo="Nome" valor={f.nome} aoMudar={campo('nome')} maxLength={80} />
      <Campo rotulo="Cargo" valor={f.cargo} aoMudar={campo('cargo')} maxLength={120} />
      <AreaTexto rotulo="Personalidade" valor={f.personalidade} aoMudar={campo('personalidade')} />
      <AreaTexto rotulo="O que faz" valor={f.o_que_faz} aoMudar={campo('o_que_faz')} />
      <AreaTexto rotulo="História" valor={f.bio} aoMudar={campo('bio')} />
      <AreaTexto rotulo="Instruções de trabalho" dica="O passo a passo que o agente segue em toda demanda." valor={f.instrucoes} aoMudar={campo('instrucoes')} />
      <Campo rotulo="Habilidades" dica="Separe por vírgula." valor={f.habilidades} aoMudar={campo('habilidades')} />
      {diretor ? null : (
        <Selecao rotulo="Ferramentas (perfil)" valor={f.perfil} aoMudar={campo('perfil')}
          opcoes={(['pensador', 'pesquisador', 'criador', 'executor'] as Perfil[]).map((p) => ({ valor: p, rotulo: `${PERFIL[p].rotulo} · ${PERFIL[p].ferramentas.join(', ')}` }))} />
      )}
      <Selecao rotulo="Modelo" valor={f.modelo} aoMudar={campo('modelo')} opcoes={(Object.keys(MODELO) as Modelo[]).map((m) => ({ valor: m, rotulo: MODELO[m] }))} />
      {erro ? <p className="evk-mudo" role="alert" style={{ color: 'var(--ev-accent-700)' }}>{erro}</p> : null}
    </Modal>
  );
}

export default function AgenteFicha({ chave }: { chave: string }) {
  const estado = useEstado();
  const setores = useSetores();
  const { dados: ficha, erro, carregando, recarregar } = useLista(() => api.agente(chave), [chave]);
  const [versaoMemoria, setVersaoMemoria] = useState(0);
  const [editando, setEditando] = useState(false);
  const [demitindo, setDemitindo] = useState(false);
  const [destino, setDestino] = useState('');
  const [movendo, setMovendo] = useState(false);

  // vários eventos do mesmo agente chegam juntos no pulso: uma recarga só, um instante depois
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const sair = inscreverEventos((e) => {
      if (e.agente_chave !== chave) return;
      if (e.tipo === 'memoria.registrada') setVersaoMemoria((v) => v + 1);
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(recarregar, 400);
    });
    return () => { sair(); if (espera.current) clearTimeout(espera.current); };
  }, [chave, recarregar]);
  useEffect(() => { setDestino(''); }, [chave]);

  const voltarPara = (setor: string | null) => acoes.selecionar(setor ? { tipo: 'setor', chave: setor } : null);

  if (!ficha) {
    return (
      <div className="evk evs">
        <Botao className="evs-voltar" variante="fantasma" pequeno icone={<IconeVoltar tamanho={14} />} onClick={() => voltarPara(null)}>Setores</Botao>
        {erro ? <Falha mensagem={erro} aoTentar={recarregar} /> : <Carregando texto={carregando ? 'Carregando a ficha...' : 'Aguardando a ficha...'} />}
      </div>
    );
  }

  // nesta casa (SO_LEITURA) a ficha só mostra: editar, mover, demitir, conversar e atribuir demanda ficam fora da tela
  const dono = !SO_LEITURA && estado?.ator.tipo === 'dono';
  const diretor = ficha.chave === 'diretor' || ficha.perfil === 'diretor';
  const inativo = ficha.status !== 'ativo';
  const perfil = PERFIL[ficha.perfil];
  const registro = ficha.registro ?? [];
  const demandas = ficha.demandas ?? [];
  const eventos24h = registro.filter((e) => Date.now() - new Date(e.criado_em).getTime() < DIA).length;
  const atual = ficha.demanda_id ? demandas.find((d) => d.id === ficha.demanda_id) ?? null : null;
  const c = ficha.contadores;

  const mover = async () => {
    if (!destino) return;
    setMovendo(true);
    try {
      await api.agentes.editar(chave, { setor_chave: destino });
      acoes.avisar(`${ficha.nome} mudou de setor.`);
      setDestino(''); await acoes.recarregar(); recarregar();
    } catch (e) { acoes.avisar(mensagem(e), 'erro'); } finally { setMovendo(false); }
  };

  return (
    <div className="evk evs">
      <Botao className="evs-voltar" variante="fantasma" pequeno icone={<IconeVoltar tamanho={14} />} onClick={() => voltarPara(ficha.setor_chave)}>{ficha.setor_nome || 'Setores'}</Botao>

      <header className="evs-ficha-topo">
        <Retrato arte={ficha.arte} nome={ficha.nome} tamanho={104} estado={ficha.estado} />
        <div className="evs-ficha-id">
          <Kicker>{ficha.setor_nome || 'sem dado'}</Kicker>
          <h2 className="evs-titulo">{ficha.nome}</h2>
          <span className="evs-texto">{ficha.cargo}{ficha.lider ? ' · líder do setor' : ''}</span>
          <div className="evs-etiquetas">
            {diretor ? <Etiqueta tom="contorno">Porta de entrada da empresa</Etiqueta> : null}
            <Etiqueta tom={ESTADO[ficha.estado]?.tom ?? 'neutro'}>{ESTADO[ficha.estado]?.rotulo ?? ficha.estado}</Etiqueta>
            {inativo ? <Etiqueta tom="alerta">Demitido</Etiqueta> : null}
          </div>
        </div>
      </header>

      <p className="evs-agora">{ficha.atividade ? `Agora: ${ficha.atividade}` : SO_LEITURA ? 'Agora: livre.' : 'Agora: livre, sem demanda em andamento.'}</p>

      {/* a escala das barras é só uma régua visual (5, 30 e 30). O número ao lado é o fato real. */}
      <div className="evs-barras">
        {SO_LEITURA ? null : <Barra rotulo="Carga" valor={c?.demandas_abertas ?? 0} max={5} texto={c ? `${c.demandas_abertas} em aberto · ${c.demandas_concluidas} concluídas` : 'sem dado'} />}
        <Barra rotulo="Memória" valor={c?.memorias ?? 0} max={30} texto={c ? `${c.memorias} memórias` : 'sem dado'} />
        <Barra rotulo="Atividade" valor={eventos24h} max={30} texto={`${eventos24h} eventos em 24h`} />
      </div>

      <div className="evs-acoes">
        {SO_LEITURA ? null : (
          <>
            <Botao variante="primario" disabled={inativo} onClick={() => acoes.abrirConversa('agente', chave)}>Conversar</Botao>
            <Botao disabled={inativo} onClick={() => acoes.abrirModal('nova-demanda', { agente_chave: chave, setor_chave: ficha.setor_chave })}>Atribuir demanda</Botao>
            <Botao disabled={inativo} onClick={() => acoes.abrirModal('convocar-reuniao', { tipo: 'sala-dono', participantes: [chave] })}>Chamar à minha sala</Botao>
          </>
        )}
        <Botao disabled={inativo} onClick={() => acoes.seguirAgente(chave)}>Localizar</Botao>
        {dono ? <Botao className="inteiro" onClick={() => setEditando(true)}>Editar</Botao> : null}
      </div>

      <Secao titulo="Ficha">
        <dl className="evs-dados">
          <dt>Personalidade</dt><dd>{ficha.personalidade || <span className="evk-mudo">sem dado</span>}</dd>
          <dt>O que faz</dt><dd>{ficha.o_que_faz || ficha.bio || <span className="evk-mudo">sem dado</span>}</dd>
          <dt>Habilidades</dt>
          <dd>{ficha.habilidades?.length ? <span className="evs-etiquetas">{ficha.habilidades.map((h) => <Etiqueta key={h}>{h}</Etiqueta>)}</span> : <span className="evk-mudo">sem dado</span>}</dd>
          <dt>Ferramentas</dt>
          <dd>{perfil ? <span className="evs-etiquetas"><Etiqueta tom="acento">{perfil.rotulo}</Etiqueta>{perfil.ferramentas.map((t) => <Etiqueta key={t} tom="contorno">{t}</Etiqueta>)}</span> : ficha.perfil}</dd>
          <dt>Modelo</dt><dd>{MODELO[ficha.modelo] ?? ficha.modelo}{ficha.agente_claude ? ` · agente ${ficha.agente_claude} no Claude Code` : ''}</dd>
          <dt>Chefe</dt>
          <dd>{ficha.chefe_chave && ficha.chefe_nome
            ? <Botao pequeno variante="fantasma" onClick={() => acoes.selecionar({ tipo: 'agente', chave: ficha.chefe_chave as string })}>{ficha.chefe_nome}</Botao>
            : <span className="evk-mudo">{diretor ? 'Responde direto ao dono' : 'sem dado'}</span>}</dd>
          <dt>Equipe</dt>
          <dd>{ficha.subordinados?.length
            ? <span className="evs-etiquetas">{ficha.subordinados.map((s) => <Botao key={s.chave} pequeno variante="fantasma" title={s.cargo} onClick={() => acoes.selecionar({ tipo: 'agente', chave: s.chave })}>{s.nome}</Botao>)}</span>
            : <span className="evk-mudo">Ninguém responde a {ficha.nome}</span>}</dd>
        </dl>
      </Secao>

      {/* treino pela tela e demanda não existem no servidor local: as duas seções ficam fora da tela nesta casa */}
      {SO_LEITURA ? null : (
        <Secao titulo="Memória" nota="é aqui que você treina o agente">
          <BlocoMemoria escopo="agente" alvo={chave} podeEditar={!!dono} versao={versaoMemoria}
            dica={`O que ${ficha.nome} deve passar a fazer, evitar ou lembrar. Vale a partir do próximo trabalho.`} />
        </Secao>
      )}

      {SO_LEITURA ? null : (
        <Secao titulo="Demanda atual">
          {atual ? (
            <Cartao regua titulo={atual.titulo || `Demanda ${atual.id}`}>
              <span className="evs-etiquetas"><Etiqueta tom={STATUS[atual.status]?.tom ?? 'neutro'}>{STATUS[atual.status]?.rotulo ?? atual.status}</Etiqueta>
                {atual.status === 'andamento' ? <span className="evs-pisca">executando com IA...</span> : null}</span>
              {atual.descricao ? <span className="evs-texto">{atual.descricao}</span> : null}
              <span className="evs-nota">#{atual.id} · iniciada em {quando(atual.iniciado_em ?? atual.criado_em)}</span>
            </Cartao>
          ) : ficha.demanda_id ? (
            <Cartao regua titulo={ficha.atividade || `Demanda ${ficha.demanda_id}`}><span className="evs-pisca">executando com IA...</span></Cartao>
          ) : <Vazio titulo="Sem demanda em andamento" texto="Use Atribuir demanda para passar um trabalho direto para este agente." />}
          {demandas.filter((d) => d.id !== atual?.id).length
            ? <ListaDemandas demandas={[...demandas.filter((d) => d.id !== atual?.id)].sort((a, b) => Number(aberta(b)) - Number(aberta(a))).slice(0, 8)} vazio="" />
            : null}
        </Secao>
      )}

      <Secao titulo="Registro de trabalho" nota={registro.length ? `${registro.length} mais recentes` : undefined}>
        {registro.length
          ? <div>{registro.slice(0, 30).map((e) => <div key={e.id} className="evs-registro"><span className="quando">{quando(e.criado_em)}</span><span>{e.texto}</span></div>)}</div>
          : <Vazio titulo="Nada registrado ainda" texto={SO_LEITURA ? 'Cada trabalho deste agente no Claude Code aparece aqui.' : 'Cada demanda, conversa e reunião deste agente aparece aqui.'} />}
      </Secao>

      {dono && !inativo ? (
        <Secao titulo="Mover para outro setor">
          <div className="evs-form">
            <Selecao aria-label="Setor de destino" valor={destino} aoMudar={setDestino} vazio="Escolha o setor de destino"
              opcoes={setores.filter((s) => s.ativo && s.chave !== ficha.setor_chave).map((s) => ({ valor: s.chave, rotulo: s.nome }))} />
            <div className="evs-form-acoes"><Botao carregando={movendo} disabled={!destino} onClick={mover}>Mover de setor</Botao></div>
          </div>
        </Secao>
      ) : null}

      {dono && !inativo ? (
        <Secao titulo="Demitir">
          {diretor
            ? <p className="evs-nota">O Diretor Geral é a porta de entrada da empresa e não pode ser demitido.</p>
            : <div className="evs-form-acoes"><Botao variante="perigo" onClick={() => setDemitindo(true)}>Demitir {ficha.nome}</Botao></div>}
        </Secao>
      ) : null}

      {editando ? <Editar ficha={ficha} aoFechar={() => setEditando(false)} aoSalvar={() => { setEditando(false); recarregar(); void acoes.recarregar(); }} /> : null}

      {demitindo ? (
        <Confirmar perigo titulo={`Demitir ${ficha.nome}?`} texto="O agente sai do mapa e deixa de receber demandas." rotuloConfirmar="Demitir"
          aoCancelar={() => setDemitindo(false)}
          aoConfirmar={async () => {
            await api.agentes.demitir(chave);
            setDemitindo(false);
            acoes.avisar(`${ficha.nome} foi demitido.`);
            voltarPara(ficha.setor_chave);
            await acoes.recarregar();
          }} />
      ) : null}
    </div>
  );
}
