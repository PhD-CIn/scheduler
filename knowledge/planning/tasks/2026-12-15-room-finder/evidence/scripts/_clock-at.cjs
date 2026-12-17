// Preload that starts this process's clock at PROVE_NOW (ISO 8601) and lets it run from there.
// Child node processes inherit it through NODE_OPTIONS, so an AC script and the API it spawns agree.
// Needed for AC-03, whose main branch is only reachable before 19:30 in America/Sao_Paulo.
const Real = Date;
const offset = Real.parse(process.env.PROVE_NOW) - Real.now();
if (Number.isNaN(offset)) throw new Error('PROVE_NOW must be an ISO 8601 instant');

globalThis.Date = new Proxy(Real, {
  construct: (target, args, newTarget) =>
    Reflect.construct(target, args.length ? args : [Real.now() + offset], newTarget),
  get: (target, prop, receiver) =>
    prop === 'now' ? () => Real.now() + offset : Reflect.get(target, prop, receiver),
});
