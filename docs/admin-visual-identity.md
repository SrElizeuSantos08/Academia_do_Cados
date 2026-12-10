# Identidade visual administrativa — etapa 1

## Objetivo
Aprimorar navegação, cards gerenciais, indicadores e tabelas da área administrativa, mantendo a identidade BBS e sem alterar a experiência dos alunos.

## Alterações
- Novo CSS isolado em public/admin-identity.css, carregado apenas por public/admin.html.
- Paleta dourada existente, contraste de textos, bordas, hierarquia numérica e destaque de navegação.
- Compatibilidade prevista com os temas existentes e preferência por movimento reduzido.
- Teste estático de isolamento das entradas aluno e portal.

## Varredura técnica
O CSS de marca, o CSS do portal e portal.js são compartilhados; editar esses arquivos diretamente pode afetar alunos e administração. Nesta etapa, foram preservados.
O editor de cursos e os fluxos de publicação são responsabilidade da outra equipe. O backend, banco, autenticação, materiais, vídeos e provas não foram modificados.
Para as próximas etapas, recomenda-se separar gestão editorial e relatórios em módulos próprios, validar concorrência e preservar os identificadores de aulas e matrículas. Relatórios devem manter autorização e proteção CSV. Não incluir atribuição de prazos nem Well.

## Validação e recuperação
Executar node tests/admin-identity.test.mjs, pnpm test, pnpm typecheck e pnpm build. Conferir visualmente /admin e /aluno em tema claro e escuro, desktop e celular, antes de integrar. O teste estático não substitui a validação visual.
Para reverter esta etapa, reverta o PR correspondente. Não há migrações nem alterações de dados.
