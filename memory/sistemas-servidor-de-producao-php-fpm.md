---
name: sistemas-servidor-de-producao-php-fpm
description: 'php artisan serve é servidor de desenvolvimento e atende uma requisição por vez · sistema com uso real publica com nginx e php-fpm (SERVER_MODE=fpm no molde); lentidão no pico com a máquina ociosa aponta para o servidor de aplicação'
metadata:
  type: feedback
---

`php artisan serve` é o servidor embutido do PHP, feito para desenvolvimento. Sem configuração, atende uma requisição por vez. Com gente usando de verdade, o caminho é nginx com php-fpm.

**Por quê:** num sistema da casa, o site travava todo dia no horário de pico com a máquina quase ociosa. Era o servidor embutido enfileirando os acessos. Medido lá: com 12 acessos simultâneos a resposta mediana passava de 2 segundos; com processos em paralelo caiu para menos de meio segundo; com php-fpm, 24 simultâneos sem fila. Um efeito colateral confundiu o diagnóstico: a tela carregava três consultas agrupadas, bastava uma atrasar para as três serem zeradas, e parecia que o dado do usuário tinha sumido.

**Como aplicar:**
- O molde traz os dois modos: `SERVER_MODE=serve` (padrão) e `SERVER_MODE=fpm` (nginx, php-fpm e supervisor). Sistema que vai ter uso real publica em `fpm` ([[molde-fabrica-apps]]).
- No modo `serve`, `PHP_CLI_SERVER_WORKERS` só vale com `--no-reload`. O `start.sh` do molde já passa.
- Armadilhas do fpm que o molde já trata, não desfazer: o pool mantém as variáveis de ambiente do container (`clear_env = no`); os pools padrão da imagem, que forçam outra porta, são removidos no boot; a troca de variáveis no arquivo do nginx mexe só na porta.
- Uma réplica só, para as rotinas agendadas não rodarem em dobro ([[sistemas-agendador-trava-presa-apos-reinicio]]).
- No molde a fila vem com o trabalhador desligado. Sistema que passar a despachar trabalho para a fila precisa ligar o trabalhador, senão o trabalho acumula em silêncio.
- Na tela, carregar partes independentes de modo que a falha de uma não zere as outras.
- Lentidão no pico com CPU sobrando: olhar o servidor de aplicação antes de culpar o código ou pedir máquina maior.
- Teste do `qa-concorrencia`: requisições em paralelo em ambiente de validação, medindo tempo de resposta e erro.
