/**
 * Formulário de rotina (criar e editar). A frequência é escolhida em quatro botões e só os campos
 * daquela frequência aparecem, para o dono não preencher horário onde ele não vale.
 */
import { useEffect, useState } from 'react';
import { api, type NovaRotina } from '../../api';
import type { Projeto, Rotina } from '../../contrato';
import { acoes, useAgentes, useSetores } from '../../loja';
import { AreaTexto, Botao, Campo, Modal, Selecao, cx } from '../../ui/kit';
import { DIAS_CURTOS, instanteNoFusoDaCena, partesNoFusoDaCena, quandoRoda, textoDoErro } from './trabalho.util';

type Quem = 'diretor' | 'setor' | 'agente';

const FREQUENCIAS: { id: Rotina['tipo']; rotulo: string }[] = [
  { id: 'unica', rotulo: 'Uma vez' },
  { id: 'diaria', rotulo: 'Todo dia' },
  { id: 'semanal', rotulo: 'Dias da semana' },
  { id: 'intervalo', rotulo: 'A cada N minutos' },
];

const QUEM: { id: Quem; rotulo: string }[] = [
  { id: 'diretor', rotulo: 'O Diretor decide' },
  { id: 'setor', rotulo: 'Um setor' },
  { id: 'agente', rotulo: 'Um agente' },
];

export default function RotinaForm({ rotina, aoFechar, aoSalvar }: { rotina: Rotina | null; aoFechar: () => void; aoSalvar: () => void }) {
  const setores = useSetores().filter((s) => s.ativo && s.tipo === 'setor');
  const agentes = useAgentes().filter((a) => a.status === 'ativo');
  const unica = partesNoFusoDaCena(rotina?.data_unica);

  const [titulo, setTitulo] = useState(rotina?.titulo ?? '');
  const [instrucao, setInstrucao] = useState(rotina?.instrucao ?? '');
  const [tipo, setTipo] = useState<Rotina['tipo']>(rotina?.tipo ?? 'diaria');
  const [dia, setDia] = useState(unica.dia);
  const [hora, setHora] = useState(rotina?.tipo === 'unica' ? unica.hora : rotina?.horario ?? '09:00');
  const [dias, setDias] = useState<number[]>(rotina?.dias_semana?.length ? rotina.dias_semana : [1, 2, 3, 4, 5]);
  const [intervalo, setIntervalo] = useState(rotina?.intervalo_min ? String(rotina.intervalo_min) : '60');
  const [quem, setQuem] = useState<Quem>(rotina?.agente_chave ? 'agente' : rotina?.setor_chave ? 'setor' : 'diretor');
  const [setor, setSetor] = useState(rotina?.setor_chave ?? '');
  const [agente, setAgente] = useState(rotina?.agente_chave ?? '');
  const [projeto, setProjeto] = useState(rotina?.projeto_id ? String(rotina.projeto_id) : '');
  const [projetos, setProjetos] = useState<Projeto[] | null>(null);
  const [erroProjetos, setErroProjetos] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let vivo = true;
    api.projetos.listar().then(
      (p) => { if (vivo) setProjetos(p); },
      (e: unknown) => { if (vivo) setErroProjetos(textoDoErro(e)); },
    );
    return () => { vivo = false; };
  }, []);

  const minutos = Number.parseInt(intervalo, 10);

  /** Monta o corpo e devolve o erro em texto quando falta algo. */
  function montar(): NovaRotina | string {
    if (!titulo.trim()) return 'Dê um título para a rotina.';
    if (!instrucao.trim()) return 'Escreva a instrução do que deve ser feito.';
    const corpo: NovaRotina = {
      titulo: titulo.trim(), instrucao: instrucao.trim(), tipo,
      horario: null, dias_semana: [], data_unica: null, intervalo_min: null,
      setor_chave: null, agente_chave: null, projeto_id: projeto ? Number(projeto) : null,
    };
    if (tipo === 'unica') {
      if (!dia || !hora) return 'Escolha a data e a hora.';
      const quando = instanteNoFusoDaCena(dia, hora);
      if (!quando) return 'Data ou hora inválida.';
      if (new Date(quando).getTime() <= Date.now()) return 'Escolha uma data e hora no futuro.';
      corpo.data_unica = quando;
      corpo.horario = hora;
    } else if (tipo === 'intervalo') {
      // o servidor recusa menos de 5 minutos: avisar aqui poupa uma ida e volta
      if (!Number.isFinite(minutos) || minutos < 5) return 'O intervalo mínimo é de 5 minutos.';
      corpo.intervalo_min = minutos;
    } else {
      if (!hora) return 'Escolha a hora.';
      corpo.horario = hora;
      if (tipo === 'semanal') {
        if (dias.length === 0) return 'Marque pelo menos um dia da semana.';
        corpo.dias_semana = [...dias].sort((a, b) => a - b);
      }
    }
    if (quem === 'setor') {
      if (!setor) return 'Escolha o setor que executa.';
      corpo.setor_chave = setor;
    }
    if (quem === 'agente') {
      const a = agentes.find((x) => x.chave === agente);
      if (!a) return 'Escolha o agente que executa.';
      corpo.agente_chave = a.chave;
      corpo.setor_chave = a.setor_chave;
    }
    return corpo;
  }

  async function salvar() {
    const corpo = montar();
    if (typeof corpo === 'string') { setErro(corpo); return; }
    setErro(null); setSalvando(true);
    try {
      if (rotina) {
        // agenda igual não vai no corpo: o servidor recalcula a próxima execução quando ela chega,
        // e corrigir só o título não pode zerar a contagem de uma rotina por intervalo
        const mesma = quandoRoda(rotina) === quandoRoda({ ...rotina, ...corpo } as Rotina) && rotina.tipo === corpo.tipo;
        const { tipo: _t, horario: _h, dias_semana: _d, data_unica: _u, intervalo_min: _i, ...resto } = corpo;
        await api.rotinas.editar(rotina.id, mesma ? resto : corpo);
      } else await api.rotinas.criar(corpo);
      acoes.avisar(rotina ? 'Rotina atualizada.' : 'Rotina criada.');
      aoSalvar();
    } catch (e) { setErro(textoDoErro(e)); }
    setSalvando(false);
  }

  const previa = quandoRoda({
    tipo, horario: tipo === 'intervalo' ? null : hora || null, dias_semana: dias,
    data_unica: tipo === 'unica' && dia && hora ? instanteNoFusoDaCena(dia, hora) : null,
    intervalo_min: Number.isFinite(minutos) ? minutos : null,
  });

  return (
    <Modal
      titulo={rotina ? 'Editar rotina' : 'Nova rotina'} kicker="Automações" aoFechar={aoFechar}
      acoes={<><Botao onClick={aoFechar}>Cancelar</Botao><Botao variante="primario" carregando={salvando} onClick={salvar}>{rotina ? 'Salvar' : 'Criar rotina'}</Botao></>}
    >
      <div className="evt-form">
        <Campo rotulo="Título" valor={titulo} aoMudar={setTitulo} placeholder="ex.: Resumo de cadastros do dia" maxLength={160} />
        <AreaTexto rotulo="Instrução do que deve ser feito" valor={instrucao} aoMudar={setInstrucao} rows={4} dica="Escreva como você pediria a uma pessoa da equipe. Cada execução vira uma demanda." />

        <div className="evt-form" style={{ gap: 6 }}>
          <span className="evt-rotulo">Frequência</span>
          <div className="evt-opcoes" role="radiogroup" aria-label="Frequência">
            {FREQUENCIAS.map((f) => (
              <button type="button" key={f.id} role="radio" aria-checked={tipo === f.id} className={cx('evt-opcao', tipo === f.id && 'marcada')} onClick={() => setTipo(f.id)}>{f.rotulo}</button>
            ))}
          </div>
        </div>

        {tipo === 'unica' ? (
          <div className="evt-dupla">
            <Campo rotulo="Data" type="date" valor={dia} aoMudar={setDia} />
            <Campo rotulo="Hora" type="time" valor={hora} aoMudar={setHora} />
          </div>
        ) : null}
        {tipo === 'diaria' || tipo === 'semanal' ? <Campo rotulo="Hora (horário da cena)" type="time" valor={hora} aoMudar={setHora} /> : null}
        {tipo === 'semanal' ? (
          <div className="evt-dias" role="group" aria-label="Dias da semana">
            {DIAS_CURTOS.map((rotulo, i) => {
              const n = i + 1;
              const marcado = dias.includes(n);
              return (
                <button type="button" key={n} aria-pressed={marcado} className={cx('evt-opcao', marcado && 'marcada')} onClick={() => setDias(marcado ? dias.filter((x) => x !== n) : [...dias, n])}>{rotulo}</button>
              );
            })}
          </div>
        ) : null}
        {tipo === 'intervalo' ? <Campo rotulo="A cada quantos minutos" type="number" min={5} inputMode="numeric" valor={intervalo} aoMudar={setIntervalo} /> : null}
        <span className="evt-nota">Vai rodar {previa}.</span>

        <div className="evt-form" style={{ gap: 6 }}>
          <span className="evt-rotulo">Quem executa</span>
          <div className="evt-opcoes" role="radiogroup" aria-label="Quem executa" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            {QUEM.map((q) => (
              <button type="button" key={q.id} role="radio" aria-checked={quem === q.id} className={cx('evt-opcao', quem === q.id && 'marcada')} onClick={() => setQuem(q.id)}>{q.rotulo}</button>
            ))}
          </div>
        </div>
        {quem === 'diretor' ? <span className="evt-nota">O Diretor Geral lê a instrução a cada execução e escolhe o setor certo.</span> : null}
        {quem === 'setor' ? <Selecao rotulo="Setor" valor={setor} aoMudar={setSetor} vazio="Escolha um setor" opcoes={setores.map((s) => ({ valor: s.chave, rotulo: s.nome }))} /> : null}
        {quem === 'agente' ? <Selecao rotulo="Agente" valor={agente} aoMudar={setAgente} vazio="Escolha um agente" opcoes={agentes.map((a) => ({ valor: a.chave, rotulo: `${a.nome} · ${a.cargo}` }))} /> : null}

        <Selecao
          rotulo="Projeto (opcional)" valor={projeto} aoMudar={setProjeto} vazio="Sem projeto"
          opcoes={(projetos ?? []).map((p) => ({ valor: String(p.id), rotulo: p.nome }))}
          dica={erroProjetos ? `Não foi possível carregar os projetos. ${erroProjetos}` : projetos === null ? 'Carregando projetos...' : projetos.length === 0 ? 'Nenhum projeto cadastrado na Incubadora.' : undefined}
        />
        {erro ? <span className="evt-erro" role="alert">{erro}</span> : null}
      </div>
    </Modal>
  );
}
