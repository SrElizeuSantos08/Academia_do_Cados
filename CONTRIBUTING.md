# Colaboração na Academia do Cados

A branch main é a referência oficial. O fluxo abaixo é recomendado, não obrigatório: não adiciona restrições de push, merge ou aprovação. Preserve as permissões e a segurança existentes da aplicação.

1. Registre a tarefa em uma Issue e indique quem está trabalhando nela, especialmente se afetar arquivos compartilhados.
2. Atualize a main local (`git switch main` e `git pull --ff-only origin main`, com trabalho local salvo).
3. Crie uma branch curta por tarefa, por exemplo `git switch -c feature/123-cursos`.
4. Use Node 24 e pnpm 11.25.0; instale com `pnpm install --frozen-lockfile`.
5. Faça commits pequenos. Antes de integrar, execute `pnpm typecheck`, `pnpm test`, `pnpm lint` e `pnpm build`; quando alterar Edge Functions, execute também `pnpm typecheck:edge` com Deno instalado.
6. Atualize a branch com a main antes de integrar e resolva conflitos revisando ambas as alterações. Não descarte mudanças de colegas nem faça force push em branches compartilhadas.
7. Abra um Pull Request para main, vincule a Issue e peça revisão quando possível. Confira os resultados do GitHub Actions; falhas são sinais para investigar, não aprovações automáticas.
8. Depois da integração, acompanhe os testes e o comportamento da aplicação. Se necessário, coordene um revert com a equipe; não reescreva o histórico compartilhado.

## Ambientes e dados

- Use configurações locais e dados de teste; nunca use credenciais ou dados reais de alunos para testes.
- Não publique arquivos .env, tokens ou informações privadas. Não desative autenticação, autorização ou políticas de acesso.
- Coordene mudanças de schema e migrações com a equipe; prefira alterações compatíveis e planeje recuperação antes de aplicar em produção.
- Alterações de deploy, dependências, autenticação e arquivos compartilhados merecem comunicação antecipada.
- O repositório secundário Devcory-ux/bbs-academy é uma fonte de referência, não substitui a main. Verifique permissão de reutilização antes de copiar código privado para este repositório público.

## Emergências

O fluxo permite correções urgentes sem aprovação obrigatória. Registre a mudança, valide o possível e revise depois. Nenhum teste elimina completamente o risco de falhas.

## Avisos de trabalho simultâneo

Consulte a [central de coordenação (#7)](https://github.com/SrElizeuSantos08/Academia_do_Cados/issues/7) antes de editar. Informe usuário, módulo, arquivos previstos, branch e tarefa ao começar; atualize ao mudar de área, pausar ou terminar. Se houver sobreposição, converse com o colega. Os avisos são voluntários e não bloqueiam edições, commits ou merges. Não indicam presença em tempo real.

## Histórico de alterações e documentação

Prefira mensagens de commit claras em português, com um prefixo como feat, fix, docs, refactor, style, test ou chore. Exemplo: `feat(cursos): adiciona filtro por categoria`. No corpo do commit ou PR, registre motivo, comportamento anterior e novo, impacto e testes. O template de PR oferece um campo específico para documentação; seu uso é voluntário.

Para gerar um relatório Markdown do histórico integrado, execute `node scripts/change-history.mjs main > historico-alteracoes.md` na raiz do repositório. Atualize a referência local antes de gerar o relatório. Também é possível informar um intervalo, como `v1.0.0..main`. O relatório inclui commits, datas, autores, mensagens e arquivos; não inventa explicações ausentes. Revise o conteúdo antes de publicar, especialmente em relação a informações sensíveis. O comando não altera a aplicação nem o Git. Os textos completos de PRs permanecem disponíveis no GitHub.
