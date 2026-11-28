/**
 * Os quatro modais globais do escritório (Nova demanda, Convocar reunião, Novo setor, Novo funcionário).
 * Ficam aqui, e não dentro de uma aba, porque abrem de qualquer lugar: barra de topo, ficha do
 * agente, chat. Quem quer abrir chama acoes.abrirModal(nome, dados) e este arquivo lê ui.modal.
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api';
import type { Modelo, Perfil, Projeto } from '../contrato';
import { acoes, useAgentes, useSetores, useUi } from '../loja';
import { AreaTexto, Botao, Campo, Modal, Selecao } from '../ui/kit';

type Dados = Record<string, unknown>;
const texto = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const mensagem = (e: unknown, padrao: string): string => (e instanceof Error && e.message ? e.message : padrao);

/** Moldura comum: formulário, erro no topo, Cancelar e o botão de salvar. Enter envia. */
function Formulario({ kicker, titulo, salvar, rotulo, ajuda, children }: {
  kicker: string; titulo: string; rotulo: string; ajuda?: ReactNode; children: ReactNode;
  /** devolve a frase do aviso de sucesso, ou lança erro (a mensagem aparece no topo do modal). */
  salvar: () => Promise<string>;
}) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    setEnviando(true); setErro(null);
    try {
      const ok = await salvar();
      acoes.avisar(ok);
      acoes.fecharModal();
    } catch (e) {
      setErro(mensagem(e, 'Não foi possível salvar. Tente de novo.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal kicker={kicker} titulo={titulo} aoFechar={acoes.fecharModal}>
      <form className="evc-form" onSubmit={enviar}>
        {erro ? <p className="evc-form-erro" role="alert">{erro}</p> : null}
        {children}
        {ajuda ? <p className="evc-form-ajuda">{ajuda}</p> : null}
        <div className="evc-form-acoes">
          <Botao type="submit" variante="primario" carregando={enviando}>{rotulo}</Botao>
          <Botao type="button" onClick={acoes.fecharModal}>Cancelar</Botao>
        </div>
      </form>
    </Modal>
  );
}

function exigir(valor: string, frase: string): string {
  const v = valor.trim();
  if (!v) throw new Error(frase);
  return v;
}

/* ───────── Nova demanda ───────── */

function NovaDemanda({ dados }: { dados: Dados }) {
  const setores = useSetores().filter((s) => s.ativo);
  const agentes = useAgentes();
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState(texto(dados.descricao));
  const [setor, setSetor] = useState(texto(dados.setor_chave));
  const [agente, setAgente] = useState(texto(dados.agente_chave));
  const [projeto, setProjeto] = useState(texto(dados.projeto_id));
  const [projetos, setProjetos] = useState<Projeto[] | null>(null);
  const [erroProjetos, setErroProjetos] = useState(false);

  useEffect(() => {
    let vivo = true;
    api.projetos.listar().then((p) => { if (vivo) setProjetos(p); }).catch(() => { if (vivo) setErroProjetos(true); });
    return () => { vivo = false; };
  }, []);

  // quem abre pela ficha do agente manda só o agente: o setor sai dele
  const setorEfetivo = setor || agentes.find((a) => a.chave === agente)?.setor_chave || '';
  const doSetor = agentes.filter((a) => a.status === 'ativo' && a.setor_chave === setorEfetivo);

  async function salvar() {
    const d = exigir(descricao, 'Escreva a descrição da demanda.');
    const criada = await api.demandas.criar({
      descricao: d,
      titulo: titulo.trim() || undefined,
      setor_chave: setorEfetivo || undefined,
      agente_chave: setorEfetivo && agente ? agente : undefined,
      projeto_id: projeto ? Number(projeto) : undefined,
    });
    return setorEfetivo ? `Demanda ${criada.id} criada e entregue ao setor.` : `Demanda ${criada.id} criada. O Diretor Geral vai analisar.`;
  }

  return (
    <Formulario kicker="Demandas" titulo="Nova demanda" rotulo="Criar demanda" salvar={salvar}
      ajuda="Sem setor, o Diretor Geral analisa e entrega ao setor dono, e aciona o RH se faltar equipe.">
      <AreaTexto rotulo="Descrição / contexto" valor={descricao} aoMudar={setDescricao} rows={4} autoFocus required placeholder="O que precisa ser feito e para quê." />
      <Campo rotulo="Título (opcional)" valor={titulo} aoMudar={setTitulo} placeholder="Se ficar vazio, sai da descrição." />
      <Selecao rotulo="Setor" valor={setorEfetivo} aoMudar={(v) => { setSetor(v); setAgente(''); }} vazio="O Diretor decide"
        opcoes={setores.map((s) => ({ valor: s.chave, rotulo: s.nome }))} />
      {setorEfetivo ? (
        <Selecao rotulo="Responsável (opcional)" valor={agente} aoMudar={setAgente} vazio="Deixar na fila do setor"
          dica={doSetor.length ? undefined : 'Este setor ainda não tem equipe.'}
          opcoes={doSetor.map((a) => ({ valor: a.chave, rotulo: `${a.nome} · ${a.cargo}` }))} />
      ) : null}
      <Selecao rotulo="Projeto (opcional)" valor={projeto} aoMudar={setProjeto} vazio="Sem projeto" disabled={!projetos}
        dica={erroProjetos ? 'Não deu para carregar os projetos. A demanda pode seguir sem projeto.' : projetos ? (projetos.length ? undefined : 'Nenhum projeto cadastrado ainda.') : 'Carregando projetos...'}
        opcoes={(projetos ?? []).map((p) => ({ valor: String(p.id), rotulo: p.nome }))} />
    </Formulario>
  );
}

/* ───────── Convocar reunião ───────── */

type Quem = 'todos' | 'setor' | 'escolhidos';

function ConvocarReuniao({ dados }: { dados: Dados }) {
  const setores = useSetores().filter((s) => s.ativo);
  const agentes = useAgentes().filter((a) => a.status === 'ativo');
  const inicial = Array.isArray(dados.participantes) ? dados.participantes.filter((p): p is string => typeof p === 'string') : [];
  const [pauta, setPauta] = useState('');
  const [tipo, setTipo] = useState<'auditorio' | 'sala-dono'>(dados.tipo === 'sala-dono' ? 'sala-dono' : 'auditorio');
  const [quem, setQuem] = useState<Quem>(inicial.length ? 'escolhidos' : dados.setor ? 'setor' : 'todos');
  const [setor, setSetor] = useState(texto(dados.setor));
  const [escolhidos, setEscolhidos] = useState<string[]>(inicial);

  const alternar = (chave: string) => setEscolhidos((l) => (l.includes(chave) ? l.filter((c) => c !== chave) : [...l, chave]));
  const comEquipe = setores.filter((s) => agentes.some((a) => a.setor_chave === s.chave));

  async function salvar() {
    const p = exigir(pauta, 'Escreva a pauta da reunião.');
    if (quem === 'setor' && !setor) throw new Error('Escolha o setor que participa.');
    if (quem === 'escolhidos' && !escolhidos.length) throw new Error('Escolha ao menos uma pessoa da equipe.');
    await api.reunioes.convocar({
      pauta: p, tipo,
      escopo: quem === 'todos' ? 'todos' : quem === 'setor' ? `setor:${setor}` : undefined,
      participantes: quem === 'escolhidos' ? escolhidos : undefined,
    });
    await acoes.recarregar();
    return tipo === 'sala-dono' ? 'Reunião convocada. A equipe está indo para a Sala do Dono.' : 'Reunião convocada. A equipe está indo para o Auditório.';
  }

  return (
    <Formulario kicker="Reuniões" titulo="Convocar reunião" rotulo="Convocar" salvar={salvar}
      ajuda="Quem for convocado anda até a sala. Ao encerrar, a ata é escrita e vira demandas e memória de quem estava lá.">
      <Campo rotulo="Pauta" valor={pauta} aoMudar={setPauta} autoFocus required placeholder="ex.: Lançamento de novembro" />
      <Selecao rotulo="Onde" valor={tipo} aoMudar={(v) => setTipo(v === 'sala-dono' ? 'sala-dono' : 'auditorio')}
        opcoes={[{ valor: 'auditorio', rotulo: 'Auditório' }, { valor: 'sala-dono', rotulo: 'Sala do Dono' }]} />
      <Selecao rotulo="Quem participa" valor={quem} aoMudar={(v) => setQuem(v as Quem)}
        opcoes={[{ valor: 'todos', rotulo: 'Toda a empresa' }, { valor: 'setor', rotulo: 'Um setor' }, { valor: 'escolhidos', rotulo: 'Escolhidos' }]} />
      {quem === 'setor' ? (
        <Selecao rotulo="Setor" valor={setor} aoMudar={setSetor} vazio="Escolha o setor"
          dica={comEquipe.length ? undefined : 'Nenhum setor tem equipe ainda.'}
          opcoes={comEquipe.map((s) => ({ valor: s.chave, rotulo: s.nome }))} />
      ) : null}
      {quem === 'escolhidos' ? (
        <div className="evc-escolha">
          <span className="evk-kicker neutro">Participantes · {escolhidos.length} de {agentes.length}</span>
          {agentes.length ? (
            <div className="lista">
              {agentes.map((a) => (
                <label key={a.chave}>
                  <input type="checkbox" checked={escolhidos.includes(a.chave)} onChange={() => alternar(a.chave)} />
                  <span><strong>{a.nome}</strong> · {a.cargo}</span>
                </label>
              ))}
            </div>
          ) : <p className="evc-form-ajuda">Ainda não há ninguém contratado.</p>}
        </div>
      ) : null}
    </Formulario>
  );
}

/* ───────── Novo setor ───────── */

function NovoSetor() {
  const [nome, setNome] = useState('');
  const [funcao, setFuncao] = useState('');

  async function salvar() {
    const n = exigir(nome, 'Dê um nome ao setor.');
    const f = exigir(funcao, 'Descreva a função do setor.');
    const criado = await api.setores.criar({ nome: n, descricao: f });
    await acoes.recarregar();
    acoes.focarSetor(criado.chave);
    return `Setor ${criado.nome} criado. Ele já está no mapa.`;
  }

  return (
    <Formulario kicker="Setores" titulo="Novo setor" rotulo="Criar setor" salvar={salvar}
      ajuda="O setor aparece no mapa vazio. Depois é só contratar.">
      <Campo rotulo="Nome do setor" valor={nome} aoMudar={setNome} autoFocus required placeholder="ex.: Dados" />
      <AreaTexto rotulo="Função do setor" valor={funcao} aoMudar={setFuncao} rows={3} required placeholder="O que este setor resolve para a empresa." />
    </Formulario>
  );
}

/* ───────── Novo funcionário ───────── */

// Descrições alinhadas ao que o motor libera de verdade em motor/perfis.mjs.
const PERFIS: { valor: Perfil; rotulo: string }[] = [
  { valor: 'pensador', rotulo: 'Pensador · pensa e escreve, não roda comando nem edita arquivo' },
  { valor: 'pesquisador', rotulo: 'Pesquisador · o mesmo, mais pesquisa na web' },
  { valor: 'criador', rotulo: 'Criador · cria arquivos e mídia na pasta do trabalho' },
  { valor: 'executor', rotulo: 'Executor · edita código e roda comandos' },
  { valor: 'diretor', rotulo: 'Diretor · roteia e delega, não executa' },
];
const MODELOS: { valor: Modelo; rotulo: string }[] = [
  { valor: 'haiku', rotulo: 'Haiku · rápido e econômico' },
  { valor: 'sonnet', rotulo: 'Sonnet · equilibrado' },
  { valor: 'opus', rotulo: 'Opus · o mais capaz' },
];

function NovoFuncionario({ dados }: { dados: Dados }) {
  const setores = useSetores().filter((s) => s.ativo);
  const [setor, setSetor] = useState(texto(dados.setor_chave));
  const [cargo, setCargo] = useState('');
  const [nome, setNome] = useState('');
  const [personalidade, setPersonalidade] = useState('');
  const [instrucoes, setInstrucoes] = useState('');
  const [habilidades, setHabilidades] = useState('');
  const [perfil, setPerfil] = useState<Perfil>('pensador');
  const [modelo, setModelo] = useState<Modelo>('sonnet');

  async function salvar() {
    if (!setor) throw new Error('Escolha o setor.');
    const c = exigir(cargo, 'Informe o cargo.');
    const ficha = await api.agentes.contratar({
      setor_chave: setor, cargo: c,
      nome: nome.trim() || undefined,
      personalidade: personalidade.trim() || undefined,
      instrucoes: instrucoes.trim() || undefined,
      habilidades: habilidades.split(',').map((h) => h.trim()).filter(Boolean),
      perfil, modelo,
    });
    await acoes.recarregar();
    acoes.selecionar({ tipo: 'agente', chave: ficha.chave });
    return `${ficha.nome} foi contratado(a) como ${ficha.cargo}.`;
  }

  return (
    <Formulario kicker="RH" titulo="Novo funcionário" rotulo="Contratar" salvar={salvar}
      ajuda="Cada funcionário é um agente de IA de verdade. O que você escrever aqui vira a instrução e a memória inicial dele.">
      <Selecao rotulo="Setor" valor={setor} aoMudar={setSetor} vazio="Escolha o setor" required
        dica={setores.length ? undefined : 'Crie um setor antes de contratar.'}
        opcoes={setores.map((s) => ({ valor: s.chave, rotulo: s.nome }))} />
      <Campo rotulo="Cargo / função" valor={cargo} aoMudar={setCargo} required placeholder="ex.: Dev Mobile" />
      <Campo rotulo="Nome (opcional)" valor={nome} aoMudar={setNome} placeholder="Vazio, o RH escolhe um nome livre." />
      <AreaTexto rotulo="Personalidade" valor={personalidade} aoMudar={setPersonalidade} rows={2} dica="Como essa IA pensa, fala e decide." />
      <AreaTexto rotulo="Instruções para a IA" valor={instrucoes} aoMudar={setInstrucoes} rows={4} dica="O que ela faz, como entrega e o que nunca deve fazer." />
      <Campo rotulo="Habilidades (separe por vírgula)" valor={habilidades} aoMudar={setHabilidades} placeholder="ex.: React Native, publicação nas lojas" />
      <Selecao rotulo="Perfil de ferramentas" valor={perfil} aoMudar={(v) => setPerfil(v as Perfil)} opcoes={PERFIS} />
      <Selecao rotulo="Modelo de IA" valor={modelo} aoMudar={(v) => setModelo(v as Modelo)} opcoes={MODELOS} />
    </Formulario>
  );
}

/* ───────── hospedeiro ───────── */

export default function Modais() {
  const { modal } = useUi();
  if (!modal) return null;
  // ao fechar, o modal desmonta: cada abertura começa com o rascunho limpo e os dados de quem abriu
  switch (modal.nome) {
    case 'nova-demanda': return <NovaDemanda dados={modal.dados} />;
    case 'convocar-reuniao': return <ConvocarReuniao dados={modal.dados} />;
    case 'novo-setor': return <NovoSetor />;
    case 'novo-funcionario': return <NovoFuncionario dados={modal.dados} />;
    default: return null;
  }
}
