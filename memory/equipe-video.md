---
name: equipe-video
description: 'Setor Vídeo do escritório · papéis de cada agente no pipeline (decupagem, cor, motion, áudio, imagens, render, revisão) e o que roda em paralelo'
metadata:
  type: reference
---

Setor **Vídeo**: edita os vídeos que o dono grava e produz reels animados. Tudo local. O motor que executa o pipeline (pasta `app\`) não vem neste kit; as fichas descrevem o fluxo para quando ele estiver instalado.

| Agente | Papel aqui |
|---|---|
| `fabrica-video` (Rosana, líder) | decupagem: lê a transcrição, decide o que fica, escreve a base do plano de edição (cortes, títulos, números, fotos na menção); briefing e roteiro de reel |
| `video-render` (Matheus) | prepara o projeto a partir do bruto, calibra a cor, renderiza prévia e vídeo inteiro, exporta por rede, faz a prévia do celular e as pranchas |
| `video-motion` (Laura) | cenas de motion, títulos que batem na fala, legenda cinética, efeitos; confere em quadro parado antes do render |
| `video-audio` (Beatriz) | narração clonada da marca, trilha livre, efeitos, medição de volume |
| `video-footage` (Davi) | foto do produto na menção, logo de parceiro, imagem gerada no PC |
| `qa-video` (Helena) | mede, olha as pranchas e aprova ou reprova, com o tempo de cada defeito |

**Ordem num vídeo gravado** (precisa do motor, não incluso neste kit): preparar e cor (`video-render`) · decupagem (`fabrica-video`) · imagens (`video-footage`) e motion (`video-motion`) · prévia · render · revisão (`qa-video`). **Em paralelo com o render:** capa (`designer`), descrição (`copy-legendas`) e revisão da capa (`qa-visual`).

**Conferir o motion sobre a imagem real, não sobre fundo cinza.** Em cinza o motion parece certo; sobre a base do vídeo, títulos podem cair no rosto ou tapar o produto. Como aplicar: depois da base (sem overlay) e antes do render final, conferir os instantes de risco sobre a base. A base custa poucos minutos, e uma rodada de render errada custa muito mais.

**Quadro parado não basta para a revisão.** A prancha de quadros parados não pega defeito que só aparece em sequência (legenda sobreposta na entrada de uma janela, título que dura 2 quadros, palavra de 0,16 s na tela). Só a revisão de tiras de quadros seguidos pega. Por isso o `qa-video` confere o vídeo pronto, não só a prancha.

Subagente não chama subagente: quem distribui é a sessão principal. Tarefa de duas ou três chamadas a sessão principal faz direto.

Ver [[estrutura-escritorio]], [[um-render-por-vez-no-projeto]] e [[rerender-compara-com-o-entregue]].
