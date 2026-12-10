# Gestão editorial — etapa 2 (incremento inicial)

Acesse Cursos e grades > Gestão editorial, em um curso existente, como administrador ou professor.

- Registra versões manualmente, rascunhos independentes e comentários com autor autenticado e data.
- Compara conteúdo atual e versão selecionada lado a lado; recupera uma versão como novo rascunho, nunca como substituição automática.
- Avisa quando o conteúdo publicado mudou desde a abertura do rascunho; cada gravação tem identificador independente, sem sobrescrever registros de colegas.
- Usa apenas consultas existentes do gateway e o namespace editorial:v1: em settings; não exige migração nem muda permissões.
- A listagem utiliza os últimos 100 eventos globais de auditoria; registros anteriores permanecem armazenados, acessíveis por ID, mas não há paginação nesta entrega.
- A grade do rascunho utiliza JSON, não o editor visual da outra equipe. Não há publicação de rascunhos, histórico automático de todas as publicações ou detecção de presença em tempo real. O editor existente segue intacto.
- Não copie dados pessoais para comentários. O backup administrativo existente inclui settings.
- Teste: node tests/editorial.test.mjs; pipeline completo do repositório antes de integrar.
- Reversão: reverter o PR; os registros editoriais permanecem armazenados, sem interferir nos cursos.
