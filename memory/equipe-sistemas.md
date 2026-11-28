---
name: equipe-sistemas
description: 'Setores de sistemas do escritório (Fábrica de Apps, Apps e PWA, Qualidade, Segurança) · quem faz o quê, a ordem das etapas de um sistema e as travas da casa'
metadata:
  type: project
---

Os setores de sistemas dão ao escritório o ofício de construir, testar, proteger e publicar sistema. O que a casa não constrói está na regra 12 do `CLAUDE.md`. Os papéis de Segurança são só defensivos.

Todo sistema nasce de uma cópia do molde ([[molde-fabrica-apps]]) em `C:\Estudio\sistemas\<nome>\`.

## Fábrica de Apps · constrói o sistema

| Agente | Papel aqui |
|---|---|
| `fabrica-apps` (líder) | recebe o pedido e o layout, escreve o roteiro das fases (o que fica igual ao molde, o que muda, telas, entidades, prova de fogo adaptada) e confere que cada fase fechou |
| `fabrica-banco` | migrations do molde e das entidades novas, índices e chaves, dados iniciais que só criam o que falta |
| `fabrica-backend` | modelos, validações, regras de acesso, rotas da API e recursos do painel; mantém estável o contrato que a tela consome |
| `fabrica-frontend` | traz telas, componentes, imagens e estilos do layout para o front do molde e troca cada dado de exemplo por chamada real à API; valida clicando na tela |
| `fabrica-fidelidade` | compara cada tela com o layout (estrutura, cor, fonte, espaçamento, animação); só marca e texto mudam; caça resíduo do molde e de outro projeto; só lê |
| `fabrica-integracao` | e-mail, armazenamento de arquivos e webhooks; testa cada ligação com um envio real; cada sistema com as próprias credenciais |
| `fabrica-deploy` | publica com o Dockerfile do molde, define variáveis, aplica migrations e valida no endereço publicado |
| `fabrica-provisionamento` | cria projeto, banco e serviço no painel de hospedagem e grava as variáveis mínimas; confere antes de criar para não duplicar |
| `fabrica-dominio` | monta a lista de registros de DNS, confere propagação e certificado, diagnostica endereço que não abre; só orienta |

## Apps e PWA · versão instalável e avisos

| Agente | Papel aqui |
|---|---|
| `fabrica-app` (líder) | roteiro para transformar um sistema web em app instalável pelo navegador, com notificações |
| `app-pwa-front` | manifest, ícones, service worker, faixa de instalar, guia por sistema e página de download, com a marca do sistema |
| `app-push-backend` | tabelas de inscrição e de fila de saída, serviço que enfileira avisos; o sistema só enfileira, não envia |
| `app-push-envio` | par de chaves de envio de cada sistema, serviço que lê a fila, entrega e limpa inscrição morta |
| `app-lojas` | empacota para loja de Android e de iPhone; só entra quando o dono aprova a fase |

## Qualidade · o portão

| Agente | Papel aqui |
|---|---|
| `fabrica-qa` (líder) | monta o roteiro de teste por risco, junta os laudos e dá o veredito aprovado ou reprovado, com evidência; não constrói nem conserta |
| `qa-app` | prova a notificação de ponta a ponta e confere a versão instalável no navegador; responde ao `fabrica-qa`, como os demais testadores |
| `qa-cadastro` | validação de cada campo, e-mail duplicado, força da senha; confere no banco se o dado ficou limpo |
| `qa-login` | senha errada, conta bloqueada, recuperação de senha, sessão que expira, tela protegida sem login |
| `qa-compra` | item do painel aparece certo na vitrine, carrinho soma certo, pedido e estoque batem |
| `qa-pagamento` | checkout em ambiente de teste, pagamento aprovado, recusado e expirado, retorno do provedor aplicado uma vez só |
| `qa-convites` | link de convite e cupom: endereço oficial, validade, limite de uso |
| `qa-regras` | limites e cotas, ação de uma vez só, virada do dia no fuso certo; a regra vale no servidor, não só na tela |
| `qa-rotinas` | rotinas agendadas e filas: horário, execução em dobro, trava presa depois de reinício |
| `qa-concorrencia` | requisições iguais em paralelo, clique duplo, duas abas, carga leve em ambiente de validação |

## Segurança · ofício defensivo

| Agente | Papel aqui |
|---|---|
| `fabrica-seguranca` (líder) | dona da postura de segurança de cada sistema; ordena as frentes por risco e faz a revisão antes da publicação |
| `seg-app` | aplicação: quem pode ver e mudar o quê (inclusive registro de outra conta), validação de entrada, cabeçalhos de segurança, segredo fora do código e da tela, dependências, limite de requisições |
| `seg-acesso` | identidade e acesso: quem entra em cada painel, segundo fator, troca de chaves, menor privilégio |
| `seg-origem` | servidor de origem: portas e serviços expostos, acesso remoto, caminho que contorna a CDN, arquivo público que não devia existir |
| `seg-edge` | borda: CDN e firewall de aplicação, TLS e redirecionamento, cache seguro, limite de requisições, DNS |
| `qa-seguranca` | portão: roda a bateria de conferência antes e depois de cada mudança de segurança e prova que o sistema continua funcionando |
| `qa-pentest` | prova pelo lado de fora que as defesas seguram, só em sistema do próprio dono, com o sim dele para aquele teste, sem carga e sem dano; relata para a equipe corrigir |

## Ordem das etapas de um sistema

1. **Pedido e layout.** O dono diz o que o sistema faz e manda o layout, ou a Criação desenha. Antes de aceitar, conferir o pedido contra o limite da casa (regra 12 do `CLAUDE.md`).
2. **Plano da direção.** A sessão principal fecha as fases, o que conta como pronto e o que fica igual ao molde, com o roteiro do `fabrica-apps`.
3. **Banco e backend.** `fabrica-banco` e depois `fabrica-backend`, na cópia do molde.
4. **Frontend com fidelidade ao layout.** `fabrica-frontend` traz as telas; `fabrica-fidelidade` confere ([[sistemas-layout-aprovado-entra-como-veio]], [[sistemas-marca-unica-sem-residuo]]).
5. **Integrações.** `fabrica-integracao`; versão instalável com o setor Apps e PWA, quando pedida.
6. **Portão da Qualidade.** `fabrica-qa` e os testadores, no sistema rodando ([[sistemas-qualidade-testa-o-fluxo-principal]]). Reprovou, volta para quem construiu.
7. **Revisão de Segurança.** `fabrica-seguranca` e as frentes que o sistema pedir.
8. **Publicação, só com o sim do dono.** `fabrica-provisionamento`, `fabrica-deploy` e `fabrica-dominio` ([[sistemas-deploy-nao-sobe-no-push]]).

## Travas da casa

- **Quem orquestra é a sessão principal.** Subagente não chama subagente. Líder de setor devolve o roteiro e os pedidos; a sessão principal distribui. Fichas que falem em líder que delega: aqui não vale.
- **Produção é sagrada.** Publicar, provisionar, rodar migration em banco no ar, mexer em DNS, CDN ou firewall, enviar para repositório remoto e qualquer envio para fora só com o sim do dono para aquela ação. Sim de ontem não vale para hoje.
- **Segredo só em `.env` preenchido por ele.** Nenhum agente pede, copia, repete em relatório nem grava chave, senha ou token em arquivo versionado.
- **Recurso que gera custo pede o sim e a estimativa:** hospedagem, banco, domínio, CDN, envio de e-mail, loja de aplicativos (regra 2 do `CLAUDE.md`).
- **Instalar qualquer coisa no PC pede o sim dele.** O que o PC precisa para sistemas está em [[molde-fabrica-apps]].
- **Limite da casa:** regra 12 do `CLAUDE.md`. Vale para todo setor, inclusive vídeo, arte e texto de divulgação.
- **Quem revisa não é quem fez.** A Qualidade e a Segurança não consertam: reprovam com evidência e devolvem.

**Por quê:** os setores supõem líder delegando, um cofre de credenciais e publicação como parte do fluxo. Aqui quem decide é a sessão principal com o dono, e nada sai do PC sem ele.

**Divisão final:** Fábrica de Apps 9, Apps e PWA 5, Qualidade 10, Segurança 7, total 31. O `qa-app` está na Qualidade, respondendo ao `fabrica-qa`: quem revisa não responde a quem planeja o que ele testa ([[direcao-leitura-critica-de-quem-nao-montou]]).

**Como aplicar:** ao receber pedido de sistema, seguir a ordem acima e dar a cada agente o brief completo (pasta do sistema, o que já foi feito, o que conta como pronto, o que não tocar). O que funcionou na prática: uma ordem por vez a cada um, agentes em paralelo só em arquivos diferentes, a direção salvando o ponto de versão depois de conferir cada volta, e os três portões (Qualidade, Segurança e a direção) rodando juntos no fim. Lições de engenharia nos arquivos `sistemas-*` do índice. Ver [[estrutura-escritorio]] e [[criar-setor-novo]].
