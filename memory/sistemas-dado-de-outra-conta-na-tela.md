---
name: sistemas-dado-de-outra-conta-na-tela
description: 'Usuário vendo dado de outra conta, intermitente e que some ao recarregar, é cache e sessão no navegador (consultas, token entre abas, pacote antigo do app instalado) · a CDN foi pista falsa na origem, mas resposta autenticada nunca fica em cache de borda'
metadata:
  type: feedback
---

Usuário vendo dado de outra conta, de forma intermitente e que some ao recarregar a página, quase sempre é cache e sessão no navegador, não a CDN. Mesmo assim, resposta autenticada nunca pode ficar guardada em cache de borda: é a defesa que impede o mesmo sintoma por outro caminho.

**Por quê:** num sistema da casa, usuários viam nome e dados de outra pessoa. A CDN foi a primeira suspeita e era pista falsa: ela devolvia tudo sem cache, e dois usuários de teste com tokens diferentes recebiam cada um o seu dado, em rodadas repetidas. O defeito tinha três camadas no cliente:
1. O cache de consultas da tela sobrevivia à troca de sessão. Quem entrava depois, no mesmo navegador, via o dado guardado do anterior.
2. O token fica no armazenamento local, que é compartilhado entre abas e entre o app instalado e o navegador, enquanto o estado da tela é por aba. Alguém entrava com outra conta numa aba e a primeira passava a consultar com o token novo. Por isso o defeito "voltou" depois do primeiro conserto, que só limpava a aba que fez o login.
3. O service worker do app instalado servia o pacote de tela antigo quando a rede engasgava. O defeito reaparecia só no horário de pico.

**Como aplicar:**
- Em toda troca de sessão (entrar, cadastrar, sair): cancelar as consultas em voo e limpar o cache de consultas.
- Ouvir a mudança do token vinda de outra aba (evento `storage`): limpar tudo e adotar a identidade nova. Gravar o usuário antes do token.
- Remontar a árvore da tela quando o identificador do usuário muda.
- Respostas da API com `no-store`, e nenhuma regra de cache de borda sobre `api/*` nem sobre rota autenticada. Conferir pelo cabeçalho de cache da resposta. Trabalho do `seg-edge`.
- Nenhum cache de servidor com dado de usuário sem o identificador do usuário na chave.
- Service worker nunca guarda `/api/`; versão nova apaga os pacotes antigos; a página casca só serve de reserva sem rede. Trabalho do `app-pwa-front`.
- Teste do `fabrica-qa` e do `qa-app`: troca de conta com duas abas e com o app instalado mais o navegador. Aba única não pega.
- "O defeito voltou": conferir se o pacote servido tem o conserto e se algum pacote antigo ainda responde.

Ver [[equipe-sistemas]] e [[sistemas-qualidade-testa-o-fluxo-principal]].
