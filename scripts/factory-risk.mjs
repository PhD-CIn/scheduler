// Classifies a change as low or high risk with the map in factory/risco.yaml.
// Usage: node scripts/factory-risk.mjs [base-ref]        (git diff <base>...HEAD, default origin/main)
//        node scripts/factory-risk.mjs --files <path>...  (an explicit list, e.g. the files a plan touches)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const { alto = [], baixo = [] } = parse(
  readFileSync('factory/risco.yaml', 'utf8'),
);

// '**/' matches zero or more directories, '**' anything, '*' one name without '/'.
const toRegExp = (glob) =>
  new RegExp(
    '^' +
      glob
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*\/|\*\*|\*|\?/g, (t) =>
          t === '**/'
            ? '(?:.*/)?'
            : t === '**'
              ? '.*'
              : t === '*'
                ? '[^/]*'
                : '[^/]',
        ) +
      '$',
  );
const [high, low] = [alto.map(toRegExp), baixo.map(toRegExp)];

const args = process.argv.slice(2);
const files =
  args[0] === '--files'
    ? args.slice(1)
    : execFileSync(
        'git',
        // --no-renames lists a rename as delete + add, so the source path is classified too.
        [
          'diff',
          '--name-only',
          '--no-renames',
          `${args[0] ?? 'origin/main'}...HEAD`,
        ],
        {
          encoding: 'utf8',
        },
      )
        .split('\n')
        .filter(Boolean);

const highRisk = files.filter(
  (f) => high.some((r) => r.test(f)) || !low.some((r) => r.test(f)),
);
if (files.length === 0) console.log('risco: baixo (nenhum arquivo alterado)');
else if (highRisk.length === 0)
  console.log(`risco: baixo (${files.length} arquivo(s), todos em "baixo")`);
else {
  console.log(
    `risco: alto (${highRisk.length} de ${files.length} arquivo(s) fora de "baixo" ou em "alto")`,
  );
  for (const f of highRisk) console.log(`  ${f}`);
}
