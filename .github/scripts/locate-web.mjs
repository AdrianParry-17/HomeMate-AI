import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const candidates = ['.', 'src', 'src/web', 'src/frontend', 'web', 'frontend', 'app'];

function main() {
  const apps = candidates.flatMap((dir) => {
    const path = join(dir, 'package.json');
    if (!existsSync(path)) return [];
    const pkg = JSON.parse(readFileSync(path, 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    return deps.vite ? [{ dir, pkg, deps }] : [];
  });

  if (!apps.length) {
    throw new Error('Blocked: no Vite package.json in the supported frontend paths. No application tests ran.');
  }
  if (apps.length > 1) {
    throw new Error('More than one Vite package found; configure the correct app directory before testing.');
  }

  const [{ dir, pkg, deps }] = apps;
  if (!existsSync(join(dir, 'package-lock.json'))) {
    throw new Error(`Missing npm lockfile in ${dir}; commit package-lock.json before using npm ci.`);
  }
  for (const name of ['lint', 'build']) {
    if (typeof pkg.scripts?.[name] !== 'string' || !pkg.scripts[name].trim()) {
      throw new Error(`Missing npm script: ${name}`);
    }
  }
  if (!deps.eslint || !deps.vitest) {
    throw new Error('Declare ESLint and Vitest as frontend dependencies.');
  }
  if (!deps['@vitest/coverage-v8'] && !deps['@vitest/coverage-istanbul']) {
    throw new Error('Declare the matching Vitest coverage provider before testing.');
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `directory=${dir}\n`, 'utf8');
  }
  console.log(`CI frontend: ${dir}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
