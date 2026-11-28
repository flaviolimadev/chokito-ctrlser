---
name: padrao-memoria
description: 'Como registrar um fato na memória do escritório (frontmatter, corpo, links) e o que vale a pena guardar'
metadata:
  type: reference
---

Cada memória é um arquivo em `memory/`, um fato por arquivo, com frontmatter:

```markdown
---
name: <slug-curto-em-kebab>
description: <resumo de uma linha, usado para decidir relevância na hora de lembrar>
metadata:
  type: user | feedback | project | reference
---

<o fato. Para feedback e project, siga com linhas **Por quê:** e **Como aplicar:**.
Ligue memórias relacionadas com [[nome-da-outra]].>
```

Tipos: `user` (quem é o usuário, preferências), `feedback` (orientações de como trabalhar, com o porquê), `project` (trabalho em curso, metas, restrições não dedutíveis do código), `reference` (ponteiros para recursos: pastas, documentos, painéis).

Depois de criar o arquivo, adicione uma linha no `MEMORY.md` (`- [Título](arquivo.md) · gancho`), dentro do grupo certo.

Guarde o que não se deduz do código: decisões, preferências, aprendizados não óbvios. Não guarde o que o repositório já registra. Datas relativas viram absolutas. Se um fato ficar errado, corrija ou apague.

Regras a mais deste escritório:
- Preferência do dono se guarda com as palavras dele entre aspas e a data. O que for interpretação de quem escreve é marcado como interpretação.
- O que é técnico de uma ferramenta (comando, parâmetro, armadilha) vai para o manual da ferramenta, não para cá.
- Texto sem travessão: ponto, vírgula ou "·".

## Estado de aprovação e gravação (regra da casa)

- **O estado de aprovação de uma peça mora em um lugar só:** a descrição (frontmatter) do arquivo dela e o primeiro parágrafo de estado do corpo. O índice (`MEMORY.md`), o histórico e as pendências só repetem. Quando o corpo recebe uma aprovação nova, descrição, linha do índice, linha do histórico e pendência são atualizadas na mesma hora.
- **Não gravar enquanto o fato muda.** Se a pergunta ao dono ainda não teve resposta, o fato fica como estava até a resposta chegar.
- **Não sobrescrever um fato confirmado por ele com um estado mais fraco.** Uma gravação feita enquanto a resposta ainda vinha pode apagar uma confirmação: nesse caso, restaurar.
- **Quem grava confere no disco o que o brief afirma** antes de escrever. O brief é um pedido, não prova.
