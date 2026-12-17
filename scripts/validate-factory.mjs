// Validates the factory tree against the Open Factory Spec v0.2.0: every file against its
// JSON Schema (factory/.schemas), then the cross-file rules of SPEC.md §5 that a schema
// cannot express. Usage: node scripts/validate-factory.mjs [factory-root]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { parse } from 'yaml';

const root = resolve(process.argv[2] ?? 'factory');
const errors = [];
const fail = (file, message) =>
  errors.push(`${relative(process.cwd(), file)}: ${message}`);

const ajv = new Ajv2020({ allErrors: true, strict: false });
const schemaDir = join(root, '.schemas');
for (const name of readdirSync(schemaDir).filter((f) =>
  f.endsWith('.schema.json'),
)) {
  ajv.addSchema({
    ...JSON.parse(readFileSync(join(schemaDir, name), 'utf8')),
    $id: name,
  });
}

function load(file, schema) {
  let text = readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
  if (file.endsWith('.md')) {
    const match = text.match(/^---\n([\s\S]*?)\n?---(?:\n|$)/);
    if (!match)
      return fail(
        file,
        'must start with a YAML frontmatter block fenced by ---',
      );
    text = match[1];
  }
  let data;
  try {
    data = parse(text) ?? {};
  } catch (error) {
    return fail(file, `invalid YAML: ${error.message}`);
  }
  if (!ajv.validate(schema, data)) {
    for (const e of ajv.errors)
      fail(file, `${e.instancePath || '/'} ${e.message}`);
  }
  return data;
}

const dirs = (path) =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    : [];

const factoryFile = join(root, 'factory.yaml');
const factory = load(factoryFile, 'factory.schema.json') ?? {};

const runners = new Set();
for (const f of existsSync(join(root, 'runners'))
  ? readdirSync(join(root, 'runners'))
  : []) {
  if (!f.endsWith('.yaml')) continue;
  load(join(root, 'runners', f), 'runner.schema.json');
  runners.add(f.replace(/\.yaml$/, ''));
}
const checkRunner = (file, runner) => {
  if (runner && !runners.has(runner))
    fail(file, `runner "${runner}" has no runners/${runner}.yaml`);
};
checkRunner(factoryFile, factory.workerDefaults?.runner);

const workers = new Map();
for (const name of dirs(join(root, 'workers'))) {
  const file = join(root, 'workers', name, 'worker.md');
  const worker = load(file, 'worker.schema.json') ?? {};
  workers.set(name, worker);
  checkRunner(file, worker.runner);
  if (factory.blueprint && worker.spawnableBy)
    fail(file, 'spawnableBy is not allowed when factory.yaml has a blueprint');
}
const foremen = [...workers]
  .filter(([, w]) => w.workerRole === 'foreman')
  .map(([name]) => name);
if (foremen.length !== 1)
  fail(
    join(root, 'workers'),
    `needs exactly one foreman worker, found ${foremen.length}`,
  );

// Blueprint: stage names unique, workers and prompt files exist, edges point to siblings, end reachable.
const stageNames = new Set();
function checkScope(scope, path) {
  const stages = scope.stages ?? {};
  const edges = (to) =>
    typeof to === 'string' ? [to] : (to ?? []).map((e) => e.stage);
  for (const target of edges(scope.start?.to)) {
    if (!(target in stages))
      fail(
        factoryFile,
        `${path}.start.to: "${target}" is not a stage in this scope`,
      );
  }
  for (const [name, stage] of Object.entries(stages)) {
    const at = `${path}.stages.${name}`;
    if (stageNames.has(name))
      fail(factoryFile, `${at}: stage name is used twice in the blueprint`);
    stageNames.add(name);
    if (stage.worker && !workers.has(stage.worker))
      fail(factoryFile, `${at}.worker: no workers/${stage.worker}/worker.md`);
    const file = stage.prompt?.file;
    if (
      file &&
      (!resolve(root, file).startsWith(root + '/') ||
        !existsSync(resolve(root, file)))
    ) {
      fail(
        factoryFile,
        `${at}.prompt.file: "${file}" does not exist inside the factory`,
      );
    }
    for (const target of edges(stage.to)) {
      if (target !== 'end' && !(target in stages))
        fail(
          factoryFile,
          `${at}.to: "${target}" is not a sibling stage or end`,
        );
    }
    if (stage.stages) checkScope(stage, at);
  }
  const seen = new Set();
  const queue = edges(scope.start?.to);
  while (queue.length) {
    const name = queue.shift();
    if (name === 'end') return;
    if (seen.has(name) || !stages[name]) continue;
    seen.add(name);
    queue.push(...edges(stages[name].to));
  }
  fail(factoryFile, `${path}: end is not reachable from start`);
}
const blueprint = factory.blueprint;
if (blueprint && !blueprint.extends) {
  if (foremen.length === 1 && blueprint.worker !== foremen[0])
    fail(factoryFile, `blueprint.worker must be the foreman (${foremen[0]})`);
  checkScope(blueprint, 'blueprint');
}

for (const name of dirs(join(root, 'automations'))) {
  const file = join(root, 'automations', name, 'automation.md');
  const automation = load(file, 'automation.schema.json') ?? {};
  checkRunner(file, automation.runner);
  if (automation.worker && !workers.has(automation.worker))
    fail(file, `worker "${automation.worker}" does not exist`);
  if (automation.stage && !stageNames.has(automation.stage))
    fail(file, `stage "${automation.stage}" is not in the blueprint`);
}

// Risk map (x-scheduler.risco): pattern lists and the merge switch.
const riskName = factory['x-scheduler']?.risco;
if (riskName) {
  const riskFile = resolve(root, riskName);
  if (!existsSync(riskFile))
    fail(factoryFile, `x-scheduler.risco: "${riskName}" does not exist`);
  else {
    const risk = parse(readFileSync(riskFile, 'utf8')) ?? {};
    for (const key of ['alto', 'baixo']) {
      const list = risk[key];
      if (
        !Array.isArray(list) ||
        list.length === 0 ||
        list.some((p) => typeof p !== 'string' || !p.trim())
      )
        fail(riskFile, `${key} must be a non-empty list of path patterns`);
    }
    if (typeof risk.merge?.automatico !== 'boolean')
      fail(riskFile, 'merge.automatico must be true or false');
    if (typeof risk.gates?.plano !== 'boolean')
      fail(riskFile, 'gates.plano must be true or false');
  }
}

// Issue templates of the repository: a new issue may only carry the factory's entry label.
const entry = factory['x-scheduler']?.labels?.entrada;
const templateDir = resolve(root, '..', '.github', 'ISSUE_TEMPLATE');
for (const f of existsSync(templateDir) ? readdirSync(templateDir) : []) {
  if (!/\.ya?ml$/.test(f) || f.startsWith('config.')) continue;
  const file = join(templateDir, f);
  const labels = parse(readFileSync(file, 'utf8'))?.labels ?? [];
  for (const label of typeof labels === 'string' ? labels.split(',') : labels) {
    if (label.trim().startsWith('fabrica:') && label.trim() !== entry)
      fail(
        file,
        `label "${label.trim()}" is not the factory entry label (${entry})`,
      );
  }
}

if (errors.length) {
  console.error(
    `Factory is invalid (${errors.length} problem${errors.length > 1 ? 's' : ''}):`,
  );
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(
  `Factory is valid: ${relative(process.cwd(), root) || '.'} (${workers.size} workers, ${stageNames.size} stages)`,
);
