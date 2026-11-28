---
name: novo-sistema
description: Constrói um sistema web (app, site com área logada, painel) do pedido até rodar no PC e passar pelos portões de Qualidade e Segurança, distribuindo as etapas pelos setores Fábrica de Apps, Apps e PWA, Qualidade, Segurança e Criação. Use quando o dono pedir um sistema, um app ou uma plataforma, ou mandar um layout para virar sistema.
---

# Sistema: do pedido até rodar e passar pelos portões, com a equipe

Você é a sessão principal, no papel do Diretor: conversa com o dono, decide e distribui. Subagente não
chama subagente; líder de setor devolve plano ou veredito, e quem dispara cada etapa é você. Narre cada
etapa em português, com notícia curta do andamento.

## Antes de começar

1. Leia `C:\Estudio\memory\MEMORY.md` e, dele, `equipe-sistemas`, `molde-fabrica-apps`, as lições que
   começam com `sistemas-` e a regra 12 do `CLAUDE.md` (o limite da casa). Leia `C:\Estudio\docs\MOLDE.md`.
2. **Confira o pedido contra o limite da casa.** Sistema com depósito de dinheiro, plano de rendimento
   e comissão por indicação em níveis, ou tela com gente e valor inventados para convencer alguém, não
   se constrói aqui. Diga isso ao dono na hora e pare. Na dúvida sobre o que o sistema faz, pergunte.
3. Dê nome ao sistema: `C:\Estudio\sistemas\<nome>\` (minúsculas e hífen). A pasta nasce de uma CÓPIA
   de `C:\Estudio\molde\` e ganha `git init` próprio. O molde nunca é editado para um sistema só.
4. Feche com o dono, uma pergunta por vez, o que só ele responde: o que o sistema faz, quem usa, se
   existe layout pronto, se cobra de alguém e por qual provedor.

## Etapas

| # | Etapa | Quem | Pronto quando |
|---|---|---|---|
| 1 | Plano por fase: o que fica igual ao molde, o que é novo, o que conta como pronto | `fabrica-apps` (devolve o plano) | plano curto, com dono por fase e as perguntas que faltam |
| 2 | Layout: usar o que o dono mandou ou desenhar as telas e a marca | `designer`, `qa-visual` | telas aprovadas por ele antes de programar |
| 3 | Banco: migrations das entidades novas e dados de exemplo | `fabrica-banco` | banco local sobe do zero, duas vezes seguidas, sem erro |
| 4 | Backend: modelos, validações, políticas de acesso, rotas e painel | `fabrica-backend` | rotas respondem com dado real e acesso negado onde deve |
| 5 | Frontend: telas do layout ligadas à API real | `fabrica-frontend` | cada tela clicada no sistema rodando, sem dado de enfeite |
| 6 | Fidelidade: tela contra layout, resíduo do molde ou de outra marca | `fabrica-fidelidade` | aceite visual, com a lista do que diverge zerada |
| 7 | Integrações: e-mail, arquivos, pagamento em modo de teste, webhooks | `fabrica-integracao` | cada integração provada em modo de teste, credencial só no `.env` |
| 7' | Versão instalável e notificações, se ele pediu | `fabrica-app` planeja; `app-pwa-front`, `app-push-backend`, `app-push-envio` | instala e recebe aviso de ponta a ponta |
| 8 | Portão da Qualidade: fluxo principal e as áreas que o sistema tem | `fabrica-qa` e os testadores (`qa-cadastro`, `qa-login`, `qa-compra`, `qa-pagamento`, `qa-convites`, `qa-regras`, `qa-rotinas`, `qa-concorrencia`, `qa-app`) | veredito APROVADO com evidência; reprovou, volta a quem fez e repete |
| 9 | Revisão de Segurança | `fabrica-seguranca`, `seg-app`, `seg-acesso`; `qa-seguranca` confere depois de cada mudança | veredito LIBERADO, sem achado grave aberto |
| 10 | Entrega ao dono: o sistema rodando no PC | sessão principal | ele viu rodando e disse o que quer mudar |
| 11 | Publicação, só se ele pedir e só com o sim dele para cada ação | `fabrica-provisionamento`, `fabrica-deploy`, `fabrica-dominio`, `seg-origem`, `seg-edge` | no ar, com prova do que foi publicado e a Qualidade repetida no endereço real. No ar vão só as migrations e o administrador (senha do `.env`, nunca impressa): dado de exemplo fica no PC |
| 12 | Memória e ponto de versão | `memoria`, sessão principal | aprendizado, histórico e pendências atualizados; commit local |

As etapas 3 e 4 vêm antes da 5. A 2 pode andar junto com a 1. Os testadores da etapa 8 rodam em
paralelo, cada um na sua área. Use só os testadores das áreas que o sistema tem.

## O que a sessão principal faz direto

- Falar com o dono e fazer as perguntas que só ele responde, uma por vez.
- Copiar o molde, criar a pasta e o git do sistema, e conferir o que cada agente devolveu abrindo o
  arquivo ou rodando o sistema. Relatório de agente não é prova.
- Decidir a ordem quando duas etapas disputam o mesmo arquivo: dois agentes nunca escrevem o mesmo
  arquivo ao mesmo tempo.

## Brief de cada delegação

Sempre com: a pasta do sistema, o que o sistema faz em duas frases, o que já foi feito (com os
caminhos), o que conta como pronto, o que não tocar e o que deve voltar no relatório. O agente só sabe
o que estiver no brief e na memória.

Tarefa grande se divide em etapas curtas: subagente que passa de uns 3 minutos pensando num turno é
cortado e recomeça do zero (`memory/sistemas-subagente-cortado-aos-3-minutos.md`).

## Travas (valem em toda etapa)

- **Rodando no PC antes de qualquer conversa sobre servidor.** O PC precisa de Composer, Node e
  Postgres 17 local (`C:\Estudio\scripts\banco-local.cmd iniciar` e `criar nome_do_sistema`;
  um banco por sistema, só neste computador, sem senha) e PHP 8.3 próprio. **No lugar de `php` e de
  `composer`, use `C:\Estudio\scripts\php83.cmd` e `C:\Estudio\scripts\composer83.cmd`:** os que respondem
  soltos no terminal são do XAMPP (PHP 8.2) e não servem ao molde. Diga isso em todo brief de sistema. O
  resto está em `docs\MOLDE.md`, seção "Instalar o ambiente de sistemas no PC": leia antes de começar.
  Instalar programa novo pede o sim do dono. `composer install` e `npm install` baixam pacotes: peça o
  sim dele uma vez por sistema, dizendo o que vai ser baixado.
- **Produção é sagrada.** Criar projeto no painel de hospedagem, publicar, mudar variável de ambiente,
  rodar migration em banco no ar, mexer em DNS, CDN ou firewall, criar repositório remoto e enviar
  código para fora: só com o sim dele para aquela ação e aquele sistema. O sim de uma ação não vale
  para a seguinte.
- **Dado de exemplo não vai para o ar.** No banco publicado entram só as migrations e o usuário
  administrador, cuja senha vem do `.env`: o seed não imprime senha em tela nem em log.
- **Segredo só no `.env` do sistema, fora do git, preenchido por ele.** A senha dele, quem digita é
  ele. Nada de segredo ou dado de cliente em memória, relatório ou conversa.
- **Só o Claude é pago.** Recurso que gera custo (servidor, banco, domínio, plano, conta de loja) pede
  o sim e o custo estimado.
- **Não inventar dado.** O que aparece como real vem do banco; lista de demonstração leva a palavra
  "exemplo". Regra de negócio que ele não disse, pergunta.
- **Teste de invasão** (`qa-pentest`) só em sistema dele, com o sim dele por alvo e por horário.
- Se um passo falhar, mostre o erro real; não siga por cima de etapa quebrada.

## Entrega (etapa 10)

Na mensagem: a primeira linha diz qual sistema é. Depois, o que ele faz hoje, como abrir no PC (o
comando e o endereço local), o que a Qualidade e a Segurança conferiram, o que ficou sem verificar e
toda dúvida dita na mensagem. Mande prints das telas principais. Termine com uma pergunta só.

## Fechamento (etapa 12)

- `memory\historico-de-entregas.md` e `memory\pendencias-abertas.md`.
- Um arquivo de memória do sistema (o que é, onde está, em que pé ficou) e uma lição `sistemas-...`
  para cada armadilha nova.
- Commit local no repositório do sistema e ponto de versão nos dois repositórios da casa (regra 9 do
  `C:\Estudio\CLAUDE.md`).
