import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const candidates = ['.', 'src', 'src/homemate-ai-frontend', 'src/web', 'src/frontend', 'web', 'frontend', 'app'];

function main() {
  const apps = candidates.flatMap((dir) => {
    const path = join(dir, 'package.json');
    if (!existsSync(path)) return [];
    const pkg = JSON.parse(readFileSync(path, 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const dedicated = !['.', 'src'].includes(dir);
    const viteConfig = ['js', 'ts', 'mjs', 'mts', 'cjs', 'cts'].some((ext) => existsSync(join(dir, `vite.config.${ext}`)));
    return dedicated || viteConfig || deps.vite || deps.expo ? [{ dir, pkg, deps }] : [];
  });

  if (!apps.length) {
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, 'present=false\n', 'utf8');
    }
    const message = 'Frontend skipped: no frontend found in the supported paths; lint, build and Vitest did not run.';
    console.log(`::notice title=Frontend skipped::${message}`);
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${message}\n`, 'utf8');
    }
    return;
  }
  if (apps.length > 1) {
    throw new Error('More than one frontend package found; configure the correct app directory before testing.');
  }

  const [{ dir, pkg, deps }] = apps;
  if (!deps.vite && !deps.expo) {
    throw new Error(`Frontend in ${dir} must declare Vite or Expo as a dependency.`);
  }
  if (!existsSync(join(dir, 'package-lock.json'))) {
    throw new Error(`Missing npm lockfile in ${dir}; commit package-lock.json before using npm ci.`);
  }
  for (const name of ['lint', 'build', 'test']) {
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
    appendFileSync(process.env.GITHUB_OUTPUT, `present=true\ndirectory=${dir}\n`, 'utf8');
  }
  console.log(`CI frontend: ${dir}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
