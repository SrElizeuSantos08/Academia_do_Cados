# Gestão editorial de cursos

Acesse **Cursos e grades → Gestão editorial** como administrador ou professor. A gestão editorial mantém os rascunhos individuais separados do conteúdo publicado e reutiliza o editor visual da grade de cursos.

- Cursos criados, alterados e publicados geram registros automáticos imutáveis com autor, data, impressão digital da versão anterior e da nova versão e cópia dos metadados/grade.
- O histórico completo é consultado por curso com cursor e paginação; busca e filtros atendem curso, responsável, intervalo de datas, versão e tipo de alteração. A consulta não depende dos últimos 100 eventos globais de auditoria.
- Rascunhos e recuperações usam o editor visual existente. Recuperar uma versão sempre cria outro rascunho; nunca substitui o curso publicado.
- A publicação percorre as mesmas validações do cadastro de cursos, incluindo IDs, módulos, aulas, avaliações, materiais, vídeos, legendas e aulas concluídas. Um rascunho baseado numa revisão antiga recebe conflito e não sobrescreve o curso.
- A gravação do curso usa comparação condicional de versão e registra o histórico e a auditoria no mesmo lote transacional. A matriz de progresso, notas, matrículas, arquivos e certificados não é reescrita.
- A publicação usa o fluxo de notificação existente para os alunos, professores e administradores elegíveis.
- O painel atualiza presença de outros editores por período curto e avisa a equipe. Não bloqueia o curso nem cria aprovação editorial obrigatória. Cada rascunho permanece independente.
- O endpoint editorial exige sessão autenticada de administrador ou professor; alunos recebem 403. Comentários são limitados a 4.000 caracteres e devem evitar dados pessoais.

## Compatibilidade do banco

Os registros ficam em `settings` sob `editorial:v1:<curso>:` e são adicionados em vez de substituir dados existentes. O gateway PostgreSQL/Supabase mantém consultas SQL em lista fechada. Para que o código use as novas consultas no Supabase, aplique a migração aditiva `20261210180548_editorial_history_gateway_20261210.sql` junto do catálogo regenerado. A migração atualiza somente a função de gateway; não cria, remove ou altera tabelas e políticas. A infraestrutura D1 não exige migração.

Antes de publicar, executar `pnpm test`, `pnpm typecheck`, `pnpm typecheck:edge` e `pnpm build`. A restauração técnica consiste em reverter o commit do módulo; os registros editoriais permanecem em settings e não alteram o progresso dos alunos.
