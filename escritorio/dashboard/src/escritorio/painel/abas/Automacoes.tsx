/**
 * Aba Automações: as rotinas agendadas do escritório (cada execução vira uma demanda de verdade)
 * e as portas para os motores de automação do painel clássico, que continuam funcionando lá.
 */
import { useState } from 'react';
import { api } from '../../api';
import type { Rotina } from '../../contrato';
import { acoes, useAgentes, useEstado, useSetores } from '../../loja';
import { IconeEditar, IconeLixeira, IconeMais, IconePlay } from '../../ui/icones';
import { Alternador, Botao, Carregando, Cartao, Confirmar, Etiqueta, Falha, Linha, Vazio, cx } from '../../ui/kit';
import RotinaForm from './RotinaForm';
import { dataHora, quandoRoda, tempoRelativo, textoDoErro, useLista } from './trabalho.util';
import './trabalho.css';

/** Telas do painel clássico. São links comuns: o painel antigo vive nas mesmas URLs dentro do v2. */
const MOTORES: { nome: string; href: string; frase: string }[] = [
  { nome: 'Disparos', href: '/disparos', frase: 'Envia mensagens em massa para listas e segmentos da base.' },
  { nome: 'Funis', href: '/funis', frase: 'Sequências automáticas de mensagens, passo a passo, por gatilho.' },
  { nome: 'CRM', href: '/crm', frase: 'Atendimento e conversas com clientes em um só lugar.' },
  { nome: 'Push', href: '/push', frase: 'Notificações enviadas direto para o aplicativo de cada projeto.' },
];

function primeiraMaiuscula(t: string): string { return t.charAt(0).toUpperCase() + t.slice(1); }

export default function AbaAutomacoes() {
  const setores = useSetores();
  const agentes = useAgentes();
  const dono = useEstado()?.ator.tipo === 'dono';
  const { dados, carregando, erro, recarregar } = useLista(() => api.rotinas.listar(), ['rotina.']);
  const [form, setForm] = useState<{ rotina: Rotina | null } | null>(null);
  const [apagar, setApagar] = useState<Rotina | null>(null);
  const [ocupada, setOcupada] = useState<number | null>(null);

  function quemExecuta(r: Rotina): string {
    if (r.agente_chave) return agentes.find((a) => a.chave === r.agente_chave)?.nome ?? r.agente_chave;
    if (r.setor_chave) return `Setor ${setores.find((s) => s.chave === r.setor_chave)?.nome ?? r.setor_chave}`;
    return 'O Diretor decide';
  }

  async function agir(r: Rotina, acao: () => Promise<unknown>, aviso: string) {
    setOcupada(r.id);
    try { await acao(); acoes.avisar(aviso); recarregar(); }
    catch (e) { acoes.avisar(textoDoErro(e), 'erro'); }
    setOcupada(null);
  }

  const ativas = (dados ?? []).filter((r) => r.ativo).length;

  return (
    <div className="evt">
      <div className="evt-topo">
        <div>
          <h2>Automações</h2>
          <span className="evt-nota">{dados ? `${ativas} de ${dados.length} rotinas ligadas` : 'sem dado'}</span>
        </div>
        <Botao variante="primario" icone={<IconeMais />} onClick={() => setForm({ rotina: null })}>Nova rotina</Botao>
      </div>
      <p className="evt-ajuda">
        Tudo que o escritório faz pode ser agendado. Escreva a instrução, escolha quando e quem executa:
        na hora marcada a rotina vira uma demanda e segue o caminho normal da equipe.
      </p>

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Rotinas agendadas</h3><span className="conta">{dados ? dados.length : ''}</span></div>
        {carregando && !dados ? <Carregando texto="Carregando rotinas..." /> : null}
        {erro && !dados ? <Falha mensagem={erro} aoTentar={recarregar} /> : null}
        {erro && dados ? <span className="evt-erro">Não foi possível atualizar a lista. {erro}</span> : null}
        {dados && dados.length === 0 ? (
          <Vazio
            titulo="Nenhuma rotina agendada"
            texto="Crie a primeira: por exemplo, um resumo dos cadastros todo dia às 09:00, feito pelo setor que você escolher."
            acao={<Botao pequeno variante="primario" onClick={() => setForm({ rotina: null })}>Nova rotina</Botao>}
          />
        ) : null}
        {(dados ?? []).map((r) => (
          <Cartao key={r.id} className={cx('evt-rotina', !r.ativo && 'parada')}>
            <div className="cabeca">
              <span className="evk-cartao-titulo">{r.titulo}</span>
              {dono ? (
                <Alternador ligado={r.ativo} desativado={ocupada === r.id} rotulo={r.ativo ? 'Ligada' : 'Desligada'}
                  aoMudar={(ligado) => agir(r, () => api.rotinas.editar(r.id, { ativo: ligado }), ligado ? 'Rotina ligada.' : 'Rotina desligada.')} />
              ) : <Etiqueta tom={r.ativo ? 'ok' : 'neutro'}>{r.ativo ? 'Ligada' : 'Desligada'}</Etiqueta>}
            </div>
            <span className="quando">{primeiraMaiuscula(quandoRoda(r))}</span>
            {r.instrucao ? <span className="instrucao">{r.instrucao}</span> : null}
            <div>
              <Linha rotulo="Próxima execução" valor={r.ativo ? (r.proxima_em ? `${dataHora(r.proxima_em)} (${tempoRelativo(r.proxima_em)})` : null) : 'Desligada'} />
              <Linha rotulo="Quem executa" valor={quemExecuta(r)} />
              <Linha rotulo="Vezes que rodou" valor={String(r.execucoes)} />
              <Linha rotulo="Última execução" valor={r.execucoes > 0 ? dataHora(r.ultima_em) : 'Ainda não rodou'} />
            </div>
            {dono ? (
              <div className="evt-fila">
                <Botao pequeno icone={<IconePlay />} carregando={ocupada === r.id} onClick={() => agir(r, () => api.rotinas.executar(r.id), 'Rotina disparada. A demanda foi criada.')}>Executar agora</Botao>
                <Botao pequeno icone={<IconeEditar />} onClick={() => setForm({ rotina: r })}>Editar</Botao>
                <Botao pequeno variante="perigo" icone={<IconeLixeira />} onClick={() => setApagar(r)}>Apagar</Botao>
              </div>
            ) : null}
          </Cartao>
        ))}
      </section>

      <section className="evt-secao">
        <div className="evt-secao-topo"><h3>Motores de automação do painel</h3></div>
        <p className="evt-ajuda">Estas telas abrem no painel clássico, com os mesmos dados de sempre.</p>
        <div className="evt-portas">
          {MOTORES.map((m) => (
            <a className="evt-porta" href={m.href} key={m.href}>
              <span className="nome"><span>{m.nome}</span><span aria-hidden="true">→</span></span>
              <span className="frase">{m.frase}</span>
            </a>
          ))}
        </div>
      </section>

      {form ? <RotinaForm rotina={form.rotina} aoFechar={() => setForm(null)} aoSalvar={() => { setForm(null); recarregar(); }} /> : null}
      {apagar ? (
        <Confirmar
          perigo titulo="Apagar esta rotina?" texto={`"${apagar.titulo}" deixa de rodar. As demandas que ela já criou continuam no histórico.`}
          rotuloConfirmar="Apagar rotina" aoCancelar={() => setApagar(null)}
          aoConfirmar={async () => { await api.rotinas.remover(apagar.id); setApagar(null); acoes.avisar('Rotina apagada.'); recarregar(); }}
        />
      ) : null}
    </div>
  );
}
