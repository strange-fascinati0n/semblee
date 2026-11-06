import { envShape, findEnvProblems } from '../src/env.schema';
import { loadLocalEnv } from './load-env';

loadLocalEnv();
const problems = new Set(findEnvProblems(process.env));
for (const name of Object.keys(envShape)) {
  const set = Boolean(process.env[name]) && !problems.has(name);
  console.log(`${set ? 'set    ' : 'missing'} ${name}`);
}
process.exit(problems.size > 0 ? 1 : 0);
