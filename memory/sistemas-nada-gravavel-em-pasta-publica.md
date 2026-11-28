---
name: sistemas-nada-gravavel-em-pasta-publica
description: 'Tudo que está em public/ é servido para a internet · log de depuração gravado ali vazou por meses num sistema e foi herdado por todos os que nasceram do mesmo molde; remover a instrumentação antes de fechar a depuração'
metadata:
  type: feedback
---

Tudo que está em `public/` é servido para a internet, por endereço direto. Log de depuração, arquivo temporário ou exportação gravados ali vazam.

**Por quê:** num sistema da casa, uma instrumentação de depuração no roteador do servidor gravava o endereço de toda requisição num arquivo dentro de `public/`. Ficou meses no ar, cresceu a dezenas de megabytes, abria por endereço direto, ficou em cache na CDN e foi herdado por todo sistema novo, porque estava no molde. Um commit tinha movido o log para uma pasta temporária e um revert trouxe de volta; ninguém removeu. O `.gitignore` ignora `*.log`, então o arquivo nunca apareceu no git. Quem achou foi uma revisão de desempenho, não uma de segurança.

**Como aplicar:**
- Nada se grava em `public/`. Log vai para a saída do container ou para `storage/logs`; arquivo enviado pelo usuário vai para o disco público do Laravel, em volume.
- Antes de fechar uma sessão de depuração, buscar e remover a instrumentação (marcadores de região, gravação em arquivo, log extra). Reverter um "mover" não é remover.
- O `server.php` do molde não grava nada em disco. Manter assim ([[molde-fabrica-apps]]).
- Conferência do `seg-origem` e do `qa-seguranca` no sistema publicado: pedir por endereço direto arquivos como `debug*.log` e `.env` e esperar que não venham.
- Arquivo que vazou: remover na origem, publicar e limpar o cache da CDN para aquele endereço, tudo com o sim do dono ([[equipe-sistemas]]).
