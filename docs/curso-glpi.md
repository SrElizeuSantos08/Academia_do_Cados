# GLPI na Prática: do Atendimento à Configuração

Curso para integrar novos funcionários e orientar clientes no uso do GLPI. São 8 módulos, 16 aulas, 80 perguntas comentadas e 8 portfólios de 6 páginas. Carga curricular sugerida: 8 horas, incluindo leitura, exercícios e avaliações; não corresponde a duração de vídeo.

## Grade

1. Primeiros passos e portal do cliente: navegação/perfis e abertura/acompanhamento de solicitações.
2. Assistência: triagem, classificação, atribuição, acompanhamentos, tarefas e solução.
3. Prazos e melhoria: SLA/OLA/calendários; problemas, mudanças, planejamento e indicadores.
4. Ativos: contexto técnico, identificação, inventário, vínculos e ciclo de vida.
5. Gerência: fornecedores, contatos, contratos, orçamento, licenças e documentos.
6. Ferramentas: conhecimento/FAQ, projetos, reservas, lembretes e relatórios.
7. Configuração: entidades, grupos, perfis, categorias, notificações, coletores e automações.
8. Operação: autenticação, integrações, manutenção, continuidade e prática integrada.

## Vídeos e conclusão

As aulas são de leitura, com `video:''` e sem `plannedVideoMinutes`. O portal identifica a produção dos vídeos como pausada; isso não bloqueia estudo, avaliações ou conclusão. O curso utiliza a regra existente: mínimo de 75%, quatro acertos em cinco questões, conclusão das duas aulas para certificado de módulo e aprovação no fechamento para certificado de curso. Há oito selos próprios.

## Compatibilidade e audiência

O conteúdo usa fundamentos GLPI 10/11 e avisa que telas, formulários, menus e permissões dependem da versão. Não foi fornecida a versão da instalação da organização. As práticas devem ocorrer em laboratório autorizado ou no papel. Clientes não recebem privilégios administrativos; as aulas indicam o público apropriado. Este curso não substitui a documentação da versão instalada nem equivale à certificação oficial GLPI.

## Arquivos e manutenção

- `content/glpi-course.json`: fonte editorial de conceitos, passos, casos, exercícios, questões e referências.
- `lib/glpi.mjs`: curso e texto dos materiais para o tutor.
- `lib/catalog.mjs`: registro junto às duas trilhas de segurança existentes.
- `public/materials/portfolio-glpi-01-2026.pdf` até `08`: portfólios.
- `scripts/generate-glpi-portfolios.py`: geração com ReportLab, conforme os demais geradores do projeto.
- `public/assets/badges/glpi-modulo-01.svg` até `08`: selos em SVG.
- `tests/glpi-course.test.mjs`: integração de autorização, progressão, materiais e certificação sem vídeo.

O curso usa a pasta `Ferramentas de TI` para não exigir concluir os cursos de segurança. A disponibilização no banco é aditiva, com ID `glpi-practice`; não substitui cursos existentes. As matrículas são registros separados: novos alunos podem selecionar o curso no cadastro; a administração pode conceder ou remover matrícula pelo painel.

## Fontes

Conteúdo original apoiado no Help Center oficial GLPI (`https://help.glpi-project.org/`) e no guia de instalação (`https://glpi-install.readthedocs.io/en/latest/`), consultados em 17/12/2026. As referências específicas constam de cada aula e portfólio.


## Adaptação concisa da formação BBS Academy - 17/12/2026

A referência BBS Academy v9 contém 8 módulos e 99 videoaulas. Foram selecionadas práticas de atendimento e documentação, sem copiar o acervo de vídeo nem dados de casos reais. A Academia do Caos mantém 8 módulos, 16 aulas, nível Intermediário, carga sugerida de 8h e vídeos em pausa.

As aulas 2, 3, 4, 5, 11, 12, 14 e 16 foram revistas para explicar abertura por e-mail, diagnóstico por hipótese/teste/resultado, apontamento de tarefas, passagem N1/N2, artigo de conhecimento, filtros, configuração por casos de teste e um caso integrado de uma página. Os trechos substituem orientações anteriores; não criam aulas ou avaliações adicionais.

Os 80 itens de avaliação, os IDs e o fechamento permanecem iguais. Não foram adotados prazos fixos ou aprovações internas como regras universais. O aluno deve confirmar acordos, versão e política local. Os portfólios dos módulos 1, 2, 3, 6, 7 e 8 acompanham a revisão; os demais são preservados.
