// Creates or updates on GitHub the factory labels declared in factory/factory.yaml
// (x-scheduler.labels). Without --apply it only prints what it would do.
// Usage: node scripts/factory-labels.mjs [--apply]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const { estagios, gates } = parse(readFileSync('factory/factory.yaml', 'utf8'))[
  'x-scheduler'
].labels;
const labels = [
  ...Object.entries(estagios).map(([stage, name]) => ({
    name,
    color: '1D76DB',
    description: `Fábrica: a issue está no estágio ${stage}.`,
  })),
  ...Object.entries(gates).map(([gate, name]) => ({
    name,
    color: 'FBCA04',
    description:
      gate === 'merge'
        ? 'Fábrica: o PR espera a revisão e o merge de uma pessoa.'
        : `Fábrica: esperando /aprovar ou /revisar no gate ${gate}.`,
  })),
];

const apply = process.argv.includes('--apply');
for (const { name, color, description } of labels) {
  console.log(
    `${apply ? 'creating' : 'would create'} ${name} (#${color}) ${description}`,
  );
  if (apply) {
    execFileSync(
      'gh',
      [
        'label',
        'create',
        name,
        '--color',
        color,
        '--description',
        description,
        '--force',
      ],
      {
        stdio: 'inherit',
      },
    );
  }
}
if (!apply)
  console.log('\nDry run. Run with --apply to create the labels on GitHub.');
