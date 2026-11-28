/**
 * Detalhe de um setor ou sala: quem trabalha ali, o que está em andamento, o que o setor sabe
 * (memória) . Sala especial ganha o atalho para a aba que cuida dela.
 */
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import { ABAS_LOCAIS, SO_LEITURA } from '../../casa';
import type { AgenteResumo, Especial } from '../../contrato';
import { acoes, inscreverEventos, useAgentes, useEstado, useSetor, type Aba } from '../../loja';
import { IconeVoltar } from '../../ui/icones';
import { Botao, Carregando, Confirmar, Etiqueta, Falha, Kicker, Retrato, Vazio } from '../../ui/kit';
import { BlocoMemoria, ESTADO, ListaDemandas, Secao, aberta, quando, useLista } from './setoresApoio';

/** sala especial → aba que cuida dela. A copa não tem aba própria. */
const ATALHO: Partial<Record<Especial, { aba: Aba; rotulo: string }>> = {
  auditorio: { aba: 'reunioes', rotulo: 'Abrir Reuniões' },
  dono: { aba: 'reunioes', rotulo: 'Abrir Reuniões' },
  automacoes: { aba: 'automacoes', rotulo: 'Abrir Automações' },
  convivencia: { aba: 'memoria', rotulo: 'Abrir Memória e convivência' },
  rh: { aba: 'memoria', rotulo: 'Abrir Memória' },
};

/** líder primeiro; quem responde a alguém do próprio setor vem logo abaixo do chefe, recuado. */
function ordenarEquipe(equipe: AgenteResumo[]): { agente: AgenteResumo; recuo: boolean }[] {
  const chaves = new Set(equipe.map((a) => a.chave));
  const raizes = equipe.filter((a) => a.lider || !a.chefe_chave || !chaves.has(a.chefe_chave))
    .sort((a, b) => Number(b.lider) - Number(a.lider) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const saida: { agente: AgenteResumo; recuo: boolean }[] = [];
  const postos = new Set<string>();
  for (const r of raizes) {
    saida.push({ agente: r, recuo: false }); postos.add(r.chave);
    for (const s of equipe) {
      if (s.chefe_chave === r.chave && !s.lider && !postos.has(s.chave)) { saida.push({ agente: s, recuo: true }); postos.add(s.chave); }
    }
  }
  // subordinado de subordinado: entra recuado no fim para ninguém sumir da lista
  for (const a of equipe) if (!postos.has(a.chave)) saida.push({ agente: a, recuo: true });
  return saida;
}

export default function SetorDetalhe({ chave }: { chave: string }) {
  const estado = useEstado();
  const setor = useSetor(chave);
  const agentes = useAgentes();
  const [versaoMemoria, setVersaoMemoria] = useState(0);
  const [removendo, setRemovendo] = useState(false);

  const equipe = useMemo(() => ordenarEquipe(agentes.filter((a) => a.setor_chave === chave && a.status === 'ativo')), [agentes, chave]);
  const demandas = useLista(() => api.demandas.listar({ setor: chave, limite: 30 }), [chave]);

  const recarregarDemandas = demandas.recarregar;
  useEffect(() => inscreverEventos((e) => {
    if (e.setor_chave !== chave) return;
    if (e.tipo.startsWith('demanda.')) recarregarDemandas();
    else if (e.tipo === 'memoria.registrada') setVersaoMemoria((v) => v + 1);
  }), [chave, recarregarDemandas]);

  const voltar = <Botao className="evs-voltar" variante="fantasma" pequeno icone={<IconeVoltar tamanho={14} />} onClick={() => acoes.selecionar(null)}>Setores</Botao>;

  if (!estado) return <div className="evk evs"><Carregando texto="Carregando o setor..." /></div>;
  if (!setor) {
    return (
      <div className="evk evs">
        {voltar}
        <Vazio titulo="Setor não encontrado" texto="Ele pode ter sido removido. Volte para a lista e escolha outro." />
      </div>
    );
  }

  // nesta casa (SO_LEITURA) a tela só mostra: ninguém edita, contrata, reúne nem abre demanda por aqui
  const dono = !SO_LEITURA && estado.ator.tipo === 'dono';
  const podeRh = !SO_LEITURA && (dono || (estado.ator.tipo === 'pessoa' && estado.ator.permissoes.includes('rh')));
  const atalhoDaSala = setor.especial ? ATALHO[setor.especial] : undefined;
  // o atalho só vale para aba que continua na tela (a parte de convivência da Memória também saiu)
  const atalho = atalhoDaSala && (!SO_LEITURA || (ABAS_LOCAIS.includes(atalhoDaSala.aba) && setor.especial !== 'convivencia')) ? atalhoDaSala : undefined;
  const trabalhando = equipe.filter((x) => x.agente.estado === 'trabalhando').length;
  const abertas = demandas.dados ? demandas.dados.filter(aberta).length : null;

  return (
    <div className="evk evs">
      {voltar}

      <header className="evs-secao" style={{ borderLeft: `6px solid ${setor.cor || 'var(--ev-divider)'}`, paddingLeft: 12 }}>
        <Kicker>{setor.tipo === 'sala' ? 'Sala' : 'Setor'}</Kicker>
        <h2 className="evs-titulo">{setor.nome}</h2>
        {setor.descricao ? <p className="evs-texto">{setor.descricao}</p> : <p className="evs-nota">Sem descrição da função deste setor.</p>}
        <span className="evs-nota">{equipe.length ? `${trabalhando} de ${equipe.length} trabalhando agora` : 'Sem equipe'}{setor.origem === 'rh' ? ' · criado pelo RH' : ''}</span>
      </header>

      <div className="evs-acoes">
        {podeRh ? <Botao variante="primario" onClick={() => acoes.abrirModal('novo-funcionario', { setor_chave: chave })}>Novo funcionário</Botao> : null}
        {SO_LEITURA ? null : <Botao onClick={() => acoes.abrirModal('nova-demanda', { setor_chave: chave })}>Nova demanda</Botao>}
        {SO_LEITURA ? null : (
          <Botao disabled={!equipe.length} title={equipe.length ? undefined : 'O setor ainda não tem equipe para reunir.'}
            onClick={() => acoes.abrirModal('convocar-reuniao', { tipo: 'auditorio', setor: chave })}>Reunir equipe</Botao>
        )}
        <Botao onClick={() => acoes.focarSetor(chave)}>Localizar no mapa</Botao>
        {atalho ? <Botao className="inteiro" variante="primario" onClick={() => acoes.abrirAba(atalho.aba)}>{atalho.rotulo}</Botao> : null}
      </div>

      <Secao titulo={`Equipe · ${equipe.length}`}>
        {equipe.length ? (
          <div className="evs-lista">
            {equipe.map(({ agente: a, recuo }) => (
              <button key={a.chave} type="button" className={recuo ? 'evs-pessoa recuo' : 'evs-pessoa'} onClick={() => acoes.selecionar({ tipo: 'agente', chave: a.chave })}>
                <Retrato arte={a.arte} nome={a.nome} tamanho={recuo ? 36 : 44} estado={a.estado} />
                <span className="quem">
                  <span className="nome">{a.nome}{a.lider ? ' · líder' : ''}</span>
                  <span className="cargo">{a.atividade || a.cargo}</span>
                </span>
                <Etiqueta tom={ESTADO[a.estado]?.tom ?? 'neutro'}>{ESTADO[a.estado]?.rotulo ?? a.estado}</Etiqueta>
              </button>
            ))}
          </div>
        ) : (
          <Vazio titulo="Ninguém trabalha aqui ainda" texto={SO_LEITURA ? 'Ninguém fixo por aqui. Setor e agente novos se pedem ao RH, no Claude Code.'
            : podeRh ? 'Contrate o primeiro funcionário deste setor, ou peça ao RH pelo chat com o Diretor.' : 'Peça ao dono ou ao RH para contratar alguém para este setor.'} />
        )}
      </Secao>

      {/* demandas não existem no servidor local: a seção fica fora da tela nesta casa */}
      {SO_LEITURA ? null : (
        <Secao titulo={`Demandas · ${demandas.dados ? demandas.dados.length : 'sem dado'}`} nota={abertas === null ? undefined : `${abertas} em aberto`}>
          {demandas.carregando && !demandas.dados ? <Carregando texto="Carregando as demandas..." /> : null}
          {demandas.erro && !demandas.dados ? <Falha mensagem={demandas.erro} aoTentar={demandas.recarregar} /> : null}
          {demandas.dados ? <ListaDemandas demandas={demandas.dados} vazio="Passe a primeira demanda a este setor pelo botão Nova demanda." /> : null}
        </Secao>
      )}

      <Secao titulo="Memória do setor" nota="vale para toda a equipe">
        <BlocoMemoria escopo="setor" alvo={chave} podeEditar={dono} versao={versaoMemoria}
          dica="Regra, padrão ou contexto que todo mundo deste setor deve seguir." />
      </Secao>

      {dono ? (
        <Secao titulo="Remover setor">
          {equipe.length ? <p className="evs-nota">Mova ou demita a equipe antes de remover o setor.</p> : null}
          <div className="evs-form-acoes"><Botao variante="perigo" disabled={equipe.length > 0} onClick={() => setRemovendo(true)}>Remover setor</Botao></div>
        </Secao>
      ) : null}

      {removendo ? (
        <Confirmar perigo titulo={`Remover ${setor.nome}?`} texto="A sala sai do mapa. O servidor só aceita remover setor sem equipe ativa." rotuloConfirmar="Remover setor"
          aoCancelar={() => setRemovendo(false)}
          aoConfirmar={async () => {
            await api.setores.remover(chave);
            setRemovendo(false);
            acoes.avisar('Setor removido.');
            acoes.selecionar(null);
            await acoes.recarregar();
          }} />
      ) : null}
    </div>
  );
}
