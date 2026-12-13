# Módulo 3 — Relatórios administrativos

O painel de relatórios complementa a área administrativa existente e usa as rotas autenticadas do LMS. Acesso limitado a administradores e professores; estudantes recebem `403`. Não altera cursos, matrículas, notas, progresso, certificados ou dados de tutor/IA.

## Indicadores e regras

- Alunos únicos e matrículas são contados no recorte de filtros; progresso e horas curriculares são calculados por matrícula.
- Aprovação final segue `certificationState`: módulos concluídos conforme a regra existente e avaliação final com nota mínima de 75%. `approved`, `failed`, `pending` e `in_progress` são estados distintos. A nota média não é usada como substituto da aprovação.
- Desempenho por curso, módulo e avaliação usa os cursos e registros de progresso reais. A visão de avaliação mostra a nota mais recente capturada e seu histórico quando disponível.
- A tabela `progress` conserva o último resultado por aula. A partir desta versão, cada envio de avaliação registra uma ocorrência não destrutiva em `settings` (`report:attempt:<data>:<id>`), com usuário, curso, avaliação, nota, resultado e data; respostas não são armazenadas. Tentativas antigas não são reconstruídas. Para registros anteriores sem evento, a interface informa que o histórico não foi armazenado.
- Certificados são contados por registro. A API continua restringindo a listagem de certificados aos administradores; professores não recebem dados de certificados.
- Datas filtram a última atividade da matrícula. Horas são carga curricular proporcional às aulas concluídas, não presença cronometrada.

## Turmas

A estrutura anterior não possuía entidade de turma nem vínculo curso-professor. O painel passa a permitir que administradores cadastrem/editem uma turma com nome, curso, professor responsável e alunos já matriculados naquele curso. As turmas ficam em registros isolados com prefixo `report:cohort:<id>` na tabela existente `settings`, sem migrar ou reescrever matrículas. A API valida papéis, situação ativa e matrícula antes de salvar. Professores consultam as turmas atribuídas a eles. Pastas/trilhas nunca são tratadas como turmas.

## Filtros e exportações

Filtros podem ser combinados por aluno/e-mail/RA, curso, trilha, módulo, avaliação, turma, professor, nível, situação da matrícula, aprovação, faixa de nota, certificado (apenas administrador), situação cadastral, progresso e período de última atividade. CSV e XLSX exportam as linhas filtradas. CSV neutraliza fórmulas; XLSX usa células de texto/número e XML escapado. A impressão/PDF usa o mesmo recorte visível, em paisagem e com cabeçalhos de tabela repetidos.

## Compatibilidade e reversão

Nenhuma migration é necessária: o banco já oferece `settings` e as consultas parametrizadas usadas pelo gateway fixo do Supabase. Eventos novos são aditivos e registros antigos permanecem intactos. Para reverter a interface/rotas, reverta o commit do módulo; os registros `report:*` podem ser mantidos para auditoria, pois não alteram o progresso acadêmico.

## Verificação

- `node tests/admin-reporting.test.mjs`
- `node tests/enhancements.test.mjs`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm typecheck:edge` (requer Deno)
