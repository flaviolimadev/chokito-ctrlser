# MEMORY

Índice da memória do escritório. Uma linha por arquivo; o conteúdo de cada fato fica no seu próprio arquivo
(nunca aqui). Padrão em [padrao-memoria.md](padrao-memoria.md). Fato novo: criar o arquivo e acrescentar uma
linha no grupo certo.

## O escritório

- [estrutura-escritorio](estrutura-escritorio.md) · Como o escritório se organiza (54 agentes em 10 setores mais a sala da Convivência, três lugares por agente, cena em pixel com API local só de leitura, molde de sistemas) e como mantê-lo coerente
- [padrao-memoria](padrao-memoria.md) · Como registrar um fato na memória do escritório (frontmatter, corpo, links) e o que vale a pena guardar
- [criar-setor-novo](criar-setor-novo.md) · Fluxo do RH para criar um setor novo no escritório (ficha, catálogo, sala, arte em pixel, memória e checagem) conforme o projeto cresce; o passo a passo operacional está na skill /novo-setor
- [equipe-video](equipe-video.md) · Setor Vídeo do escritório · papéis de cada agente no pipeline (decupagem, cor, motion, áudio, imagens, render, revisão) e o que roda em paralelo
- [equipe-criacao-e-copy](equipe-criacao-e-copy.md) · Setores Criação e Copy do escritório · quem faz capa de Reels, catálogo em PDF, carrossel, roteiro de reel, descrição dos vídeos e anúncio
- [pesquisa](pesquisa.md) · Setor Pesquisa do escritório · pesquisa de virais sem API e análise de estilo de edição quadro a quadro

## Operação e método

- [direcao-revisao-e-uma-ordem-por-vez](direcao-revisao-e-uma-ordem-por-vez.md) · Lição da direção · antes de mandar arte nova ao dono, comparar com o padrão já aprovado; revisão de quem não fez antes de qualquer envio; uma ordem por vez aos designers; texto conferido com a pesquisa
- [direcao-leitura-critica-de-quem-nao-montou](direcao-leitura-critica-de-quem-nao-montou.md) · Lição da direção · a checagem automática passou com zero defeito e a leitura do calibrador, de quem não montou, achou 3 graves e 8 médios; estrutura nova de agentes só é dada como pronta depois das duas, e ficha copiada de modelo se lê inteira contra o PC e a casa
- [um-render-por-vez-no-projeto](um-render-por-vez-no-projeto.md) · Um projeto, um render por vez: ninguém roda comando de montagem no projeto enquanto outro render está em curso · um caso custou um render de 14 min
- [rerender-compara-com-o-entregue](rerender-compara-com-o-entregue.md) · Antes de renderizar de novo um vídeo já entregue, comparar o rascunho com o arquivo entregue · num caso real uma regra do molde tinha sumido e uma cena sairia cortada
- [historico-de-entregas](historico-de-entregas.md) · Lista das entregas feitas ao dono (vídeos, peças, sistemas), com a pasta de cada uma e a situação
- [pendencias-abertas](pendencias-abertas.md) · Quadro de pendências do escritório · lista curta do que espera resposta do dono, pontos abertos de qualidade e o que segue sem verificar

## Sistemas

- [equipe-sistemas](equipe-sistemas.md) · Setores de sistemas do escritório (Fábrica de Apps, Apps e PWA, Qualidade, Segurança) · quem faz o quê, a ordem das etapas de um sistema e as travas da casa
- [molde-fabrica-apps](molde-fabrica-apps.md) · O molde Laravel neutro da Fábrica de Apps fica em C:\Estudio\molde · cada sistema nasce de uma cópia em C:\Estudio\sistemas\<nome>, com git próprio; o PC precisa de PHP 8.3, Composer, Node e Postgres 17 portátil (scripts php83.cmd, composer83.cmd, banco-local.cmd e servir-sistema.cmd); publicar é outra etapa, só com o sim do dono
- [sistemas-502-que-nao-passa-e-deploys-que-se-cancelam](sistemas-502-que-nao-passa-e-deploys-que-se-cancelam.md) · 502 que dura minutos depois de publicar é o sistema quebrando ao iniciar, não o container trocando · e dois disparos de publicação no mesmo serviço se cancelam: um disparo, uma sessão, e esperar
- [sistemas-agendador-trava-presa-apos-reinicio](sistemas-agendador-trava-presa-apos-reinicio.md) · Reinício no meio de uma rotina agendada deixa a trava do withoutOverlapping presa no banco por até 24 h e a rotina para, enquanto as outras seguem · validade proporcional à frequência e schedule:clear-cache no boot
- [sistemas-agente-ao-vivo-e-caixa-de-pedidos](sistemas-agente-ao-vivo-e-caixa-de-pedidos.md) · Layout que promete "o Claude produzindo ao vivo" vira caixa de pedidos lida pela sessão do estúdio, com sinal honesto · nunca progresso simulado nem resposta fingida; o texto do pedido é dado, não ordem
- [sistemas-auditoria-por-trilhas](sistemas-auditoria-por-trilhas.md) · Método para "analise tudo e deixe sem defeito": auditoria só de leitura com uma dimensão por auditor, um cético por achado, correção em trilhas por dono de arquivo e regressão com olhos novos
- [sistemas-checagem-diaria-com-fuso](sistemas-checagem-diaria-com-fuso.md) · Checagem "já fez hoje?" com conversão de fuso errada sobre data guardada em UTC nunca fecha e libera ação repetida · comparar por intervalo do dia local convertido para UTC, com trava de linha na transação
- [sistemas-dado-de-outra-conta-na-tela](sistemas-dado-de-outra-conta-na-tela.md) · Usuário vendo dado de outra conta, intermitente e que some ao recarregar, é cache e sessão no navegador (consultas, token entre abas, pacote antigo do app instalado) · a CDN foi pista falsa na origem, mas resposta autenticada nunca fica em cache de borda
- [sistemas-deploy-nao-sobe-no-push](sistemas-deploy-nao-sobe-no-push.md) · Publicar um sistema não acontece no envio ao repositório · é uma chamada à API do painel de hospedagem (ou o botão dele), só HTTP 200 confirma o disparo e só o commit servido prova que subiu
- [sistemas-git-add-por-caminho](sistemas-git-add-por-caminho.md) · git add em tudo leva arquivo grande solto para o commit, o remoto recusa o envio inteiro e a publicação segue no código antigo em silêncio · adicionar por caminho, conferir o commit no remoto e a caixa do caminho no Windows
- [sistemas-ip-real-atras-da-cdn](sistemas-ip-real-atras-da-cdn.md) · Atrás de uma CDN o sistema enxerga o IP da borda, e todo limite por IP vira um balde só para todos os visitantes · a CDN repassa o IP real num cabeçalho próprio, o middleware do molde lê, e os limitadores têm nome
- [sistemas-layout-aprovado-entra-como-veio](sistemas-layout-aprovado-entra-como-veio.md) · Layout aprovado entra no sistema como veio: telas copiadas, só a fonte dos dados muda, por um adaptador · recolorir as telas do molde não serve; e confirmar que a tela editada é a rota viva, não código órfão
- [sistemas-limitador-de-requisicao-com-nome](sistemas-limitador-de-requisicao-com-nome.md) · Dois limites de requisição sem nome dividem o mesmo contador por usuário · num sistema da casa, 19 leituras e depois um pedido davam "muitas tentativas"; todo limite ganha nome e chave própria; achado pela Qualidade
- [sistemas-marca-unica-sem-residuo](sistemas-marca-unica-sem-residuo.md) · Título, descrições, ícones, textos e endereços de um sistema são só dele · zero resíduo do molde, do Catálogo de exemplo ou de outro projeto, e nenhuma URL fixa no código; busca de resíduo antes da Qualidade
- [sistemas-nada-gravavel-em-pasta-publica](sistemas-nada-gravavel-em-pasta-publica.md) · Tudo que está em public/ é servido para a internet · log de depuração gravado ali vazou por meses num sistema e foi herdado por todos os que nasceram do mesmo molde; remover a instrumentação antes de fechar a depuração
- [sistemas-numero-da-tela-sai-da-fonte-da-regra](sistemas-numero-da-tela-sai-da-fonte-da-regra.md) · Todo número que a tela mostra sai da mesma fonte que a regra do servidor usa · a tela exibe, não recalcula; conta refeita na tela e lista de tipos repetida divergem em centavos e o usuário confere
- [sistemas-qualidade-testa-o-fluxo-principal](sistemas-qualidade-testa-o-fluxo-principal.md) · Nada vai ao ar sem a Qualidade testar o fluxo principal de ponta a ponta no sistema rodando · fez, testou, validou e só então se fala em publicar; tela de leitura funcionando não prova nada e API certa não é tela certa
- [sistemas-seeder-nao-sobrescreve-o-painel](sistemas-seeder-nao-sobrescreve-o-painel.md) · Seeder que roda a cada publicação e faz update apaga o que o administrador editou pelo painel · dado configurável só é inserido quando ainda não existe; o molde já faz assim
- [sistemas-servidor-de-producao-php-fpm](sistemas-servidor-de-producao-php-fpm.md) · php artisan serve é servidor de desenvolvimento e atende uma requisição por vez · sistema com uso real publica com nginx e php-fpm (SERVER_MODE=fpm no molde); lentidão no pico com a máquina ociosa aponta para o servidor de aplicação
- [sistemas-subagente-cortado-aos-3-minutos](sistemas-subagente-cortado-aos-3-minutos.md) · Em fluxo com vários agentes, subagente que passa uns 3 minutos pensando num turno sem agir é cortado e recomeça do zero, em laço · dividir a tarefa em etapas curtas, com um objetivo cada; medido na ferramenta de workflow, não conferido neste escritório
- [Licença de uso](licenca-de-uso.md) · cópia licenciada a carloseduardolimadasilvabigode@gmail.com, código 64BF-B0A5-5277; uso pessoal e intransferível
