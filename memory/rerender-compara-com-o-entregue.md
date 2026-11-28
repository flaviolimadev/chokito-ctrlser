---
name: rerender-compara-com-o-entregue
description: 'Antes de renderizar de novo um vídeo já entregue, comparar o rascunho com o arquivo entregue · num caso real uma regra do molde tinha sumido e uma cena sairia cortada'
metadata:
  type: feedback
---

Num caso real, um vídeo precisou de novo render por uma palavra de legenda. O rascunho, comparado lado a lado com o vídeo entregue, mostrou que uma cena tinha mudado sozinha: os cartões ficaram maiores e o primeiro saía cortado pela borda. Uma regra de CSS tinha sumido do molde de vídeo numa reescrita do arquivo de cenas. Quem pegou foi a `video-motion`, porque o brief pedia a comparação com o entregue.

**Por quê:** o molde muda de um vídeo para o outro. A prova de regressão feita entre dois rascunhos não acusou a perda, porque os dois já estavam sem a regra.

**Como aplicar:**
- Novo render de vídeo já entregue: antes, guardar o entregue com outro nome (`saida\final_*_antes_<motivo>.mp4`) e pedir à `video-motion` a comparação do rascunho com ele em cenas de todos os tipos (janela, título, lista, fluxo, cartão final). Depois do render, a `qa-video` compara o vídeo inteiro com o entregue.
- Prova de regressão do molde se faz contra um vídeo entregue, nunca contra o rascunho anterior.
- Reescrever um arquivo do molde inteiro é arriscado: conferir no fim que cada recurso descrito no manual do projeto ainda está no arquivo. Com o git local, o histórico do molde fica guardado.
- Comparar o render novo com o anterior, quadro a quadro, por PSNR, mostra em que trechos a imagem mudou sem ver o vídeo todo.

Vale para o motor de vídeo (`app\`), que não vem neste kit. Ver também [[equipe-video]] e [[um-render-por-vez-no-projeto]].
