# Datto RMM na Prática: Monitoramento e Gestão Remota

Curso intermediário para novos funcionários e clientes, seguindo a estrutura do GLPI: 8 módulos, 16 aulas, 80 perguntas comentadas, 8 portfólios e 8 selos. Carga curricular estimada: 8 horas de leitura, prática e avaliações. Vídeos em pausa, sem impedir a conclusão das aulas.

| Módulo | Aulas |
| --- | --- |
| Fundamentos e acesso responsável | 01 — Entenda o Datto RMM e seu papel; 02 — Use contas individuais e permissões adequadas |
| Dispositivos e agentes | 03 — Localize o equipamento e confira o inventário; 04 — Planeje a instalação e o ciclo do agente |
| Atendimento remoto | 05 — Prepare e conduza uma sessão Web Remote; 06 — Resolva falhas de conexão sem improvisar |
| Monitoramento e triagem | 07 — Leia indicadores e escolha o próximo teste; 08 — Trate alertas com prioridade e evidências |
| Políticas e manutenção | 09 — Planeje políticas e confira os alvos; 10 — Organize a manutenção sem ocultar riscos |
| Atualizações e conformidade | 11 — Leia o estado de patches e planeje a janela; 12 — Valide a atualização e trate exceções |
| Automação com controle | 13 — Avalie componentes antes de executar; 14 — Escolha jobs imediatos ou agendados |
| Gestão e operação integrada | 15 — Produza relatórios com contexto e privacidade; 16 — Conclua um atendimento do alerta ao acompanhamento |

Cada aula apresenta cenário, objetivo, conceitos, passos, decisão prática, exercício, checklist e cinco questões com explicações. Os exercícios usam dados fictícios e podem ser respondidos no papel. Não fornecem scripts executáveis nem exigem ações na produção do cliente.

## Progresso e certificação

O curso tem ID `datto-rmm-practice`, módulos `datto-m1` a `datto-m8` e aulas `datto-l1` a `datto-l16`. A pasta `Monitoramento e Gestão Remota` permite início independente do GLPI e de Segurança Digital. A liberação das aulas é sequencial dentro do curso.

A nota mínima da plataforma é 75%; com cinco perguntas de mesmo peso, são necessários quatro acertos (80%). A conclusão das duas aulas permite o certificado de uma hora do módulo. O certificado final de oito horas exige todos os módulos e aprovação na avaliação de fechamento. Os certificados utilizam o cadastro e os mecanismos existentes de identificação e validação. Não equivalem a certificação oficial Datto.

## Arquivos e manutenção

- `content/datto-course.json`: fonte editorial das aulas e perguntas.
- `lib/datto.mjs`: catálogo e material textual usado pelo tutor.
- `scripts/generate-datto-portfolios.py`: geração dos oito PDFs, com logos oficiais da BBS Academy e BBS ONE e fundo claro.
- `public/materials/portfolio-datto-01-2026.pdf` a `08`: seis páginas por módulo.
- `public/assets/badges/datto-modulo-01.svg` a `08`: selos próprios do curso.
- `tests/datto-course.test.mjs`: autorização, progressão sem vídeo, avaliações, matrículas independentes e certificados.

O conteúdo foi elaborado com base no Help oficial do Datto RMM, consultado em 17/12/2026. As URLs específicas estão em cada aula e PDF. Requisitos, nomes de menus e recursos podem mudar conforme versão, sistema, agente e permissões. O curso distingue Managed e OnDemand, controles de consentimento, efeitos de manutenção, auditoria de patches e contexto de jobs. A operação real depende de autorização, conta e licenciamento separados.

A inclusão no banco deve ser aditiva, sem modificar cursos, matrículas, progresso ou certificados anteriores. Alunos novos podem selecionar o curso no cadastro; a equipe administra matrículas pelo painel. A implantação inicial pode matricular os usuários ativos já matriculados no GLPI, mantendo os demais acessos inalterados.
