import { execFileSync } from 'node:child_process';

const range = process.argv[2] ?? 'HEAD';
if (process.argv.length > 3 || range.startsWith('-')) {
  console.error('Uso: node scripts/change-history.mjs [referência ou intervalo]');
  process.exit(1);
}
const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const hashes = git(['log', '--format=%H', range, '--']).trim().split('\n').filter(Boolean);
const out = ['# Histórico de alterações', '', 'Gerado do histórico Git. As mensagens são registros dos autores; não constituem uma validação das mudanças.', ''];
const clean = (s) => s.replace(/[\r\n]+/g, ' ').replace(/[<>]/g, '');
for (const hash of hashes) {
  const [sha, date, author, ...messageParts] = git(['show', '-s', '--format=%H%x00%aI%x00%an%x00%B', hash, '--']).split('\0');
  const message = messageParts.join('\0').trim();
  const files = git(['diff-tree', '--root', '-m', '--no-commit-id', '--name-only', '-r', '-z', hash, '--']).split('\0').filter(Boolean);
  out.push('## ' + clean(message.split('\n')[0] || '(sem descrição)'), '', '- Commit: `' + sha + '`', '- Data: ' + clean(date), '- Autor: ' + clean(author), '', '### Mensagem registrada', '', ...message.split('\n').map(line => '    ' + line), '', '### Arquivos', '', ...[...new Set(files)].map(file => '    ' + JSON.stringify(file)), '');
}
process.stdout.write(out.join('\n') + '\n');
