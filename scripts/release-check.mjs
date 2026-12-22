import { copyFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';

const root = realpathSync('.');
const npm = process.env.npm_execpath;
if (!npm || !existsSync(npm)) throw Error('Run this release gate with npm run release:check.');

// Only the scratch harness receives working database credentials. Build and
// schema validation use a deliberately unreachable database, never local data.
const env = { ...process.env, DATABASE_URL: 'mysql://fixture:fixture@127.0.0.1:1/fresh' };
delete env.DATABASE_ADMIN_URL;
delete env.DEMO_PASSWORD;
delete env.JWT_SECRET;
delete env.INTEGRATION_KEY;
delete env.PLATFORM_2FACTOR_KEY;

function run(title, args, options = {}) {
  console.log(`\n[release] ${title}`);
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit', windowsHide: true, ...options });
  if (result.error || result.status !== 0) throw Error(`${title} failed.`);
}

function ensurePrismaClient() {
  const generated = join(root, 'node_modules/.prisma/client/schema.prisma');
  const clientVersion = join(root, 'node_modules/@prisma/client/package.json');
  const generatedVersion = join(root, 'node_modules/.prisma/client/package.json');
  const schema = join(root, 'apps/api/prisma/schema.prisma');
  const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const version = file => JSON.parse(readFileSync(file, 'utf8')).version;
  let matches = false;
  if (existsSync(generated) && existsSync(generatedVersion) && existsSync(clientVersion) && version(generatedVersion) === version(clientVersion)) {
    const parent = join(root, '.private');
    mkdirSync(parent, { recursive: true });
    const temporary = mkdtempSync(join(parent, 'schema-check-'));
    try {
      const formatted = join(temporary, 'schema.prisma');
      copyFileSync(schema, formatted);
      run('Verify generated Prisma schema', [join(root, 'node_modules/prisma/build/index.js'), 'format', '--schema', formatted]);
      matches = read(formatted) === read(generated);
    } finally {
      const target = realpathSync(temporary);
      if (dirname(target) === realpathSync(parent) && basename(target).startsWith('schema-check-')) {
        rmSync(target, { recursive: true, maxRetries: 3 });
      }
    }
  }
  if (!matches) run('Generate Prisma client', [npm, 'run', 'db:generate']);
  else console.log('[release] Generated Prisma client matches the source schema.');
}

try {
  run('Dependency audit', [npm, 'audit', '--audit-level=low']);
  ensurePrismaClient();
  run('Schema, type checks and isolated production web build', [npm, 'run', 'check']);
  run('Fresh migration replay and isolated API security tests', [npm, 'run', 'test:security:scratch']);
  console.log('\n[release] All local release checks passed.');
} catch (error) {
  console.error('[release] Gate failed:', error.message);
  process.exitCode = 1;
}
