import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { usesSql, type ProjectConfig } from './config'
import { appDependencies, versionsOf } from './dependencies'
import { renderConditions, type Flags } from './template'

/** Used only when the chosen package manager cannot report its version. */
const FALLBACK_VERSIONS = { npm: '11.6.3', pnpm: '10.23.0', yarn: '1.22.22', bun: '1.3.3' } as const

const DATABASE_URLS = {
  none: '',
  postgres: 'postgresql://postgres:postgres@localhost:5432/',
  mysql: 'mysql://root:root@localhost:3306/',
  mongo: 'mongodb://localhost:27017/',
} as const

type Write = (path: string, content: string) => void
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'

export function packageManagerVersion(name: ProjectConfig['packageManager']): string | undefined {
  try {
    // Windows starts npm, pnpm and yarn through .cmd files, which need a shell. The name is from a fixed list.
    const output = execFileSync(name, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell: process.platform === 'win32' })
    return /^\d+\.\d+\.\d+/.exec(output.trim())?.[0]
  } catch {
    return undefined
  }
}

export function generateProject(target: string, templates: string, config: ProjectConfig): void {
  const monorepo = config.type === 'monorepo'
  const typescript = config.language === 'typescript'
  const bun = config.packageManager === 'bun'
  const sql = usesSql(config)
  const { framework, database, features } = config
  const auth = features.includes('auth')
  const app = monorepo ? join(target, 'apps/api') : target
  const flags: Flags = {
    logger: features.includes('logger'),
    security: features.includes('security'),
    validation: features.includes('validation'),
    auth,
    database: database !== 'none',
  }

  const write: Write = (path, content) => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  const read = (path: string) => renderConditions(readFileSync(join(templates, config.language, path), 'utf8').replaceAll('\r\n', '\n'), flags, path)
  const code = (from: string, to: string) => write(join(app, `${to}.${typescript ? 'ts' : 'js'}`), read(from))

  code('common/config.ts', 'src/config')
  code('common/logger.ts', 'src/logger')
  code(`${framework}/app.ts`, 'src/app')
  code(`${framework}/index.ts`, 'src/index')
  if (flags.security) code(`${framework}/security.ts`, 'src/security')
  if (flags.validation) code(`${framework}/validate.ts`, 'src/validate')
  if (auth) {
    code('common/tokens.ts', 'src/auth/tokens')
    code('common/service.ts', 'src/auth/service')
    code(`${framework}/auth-routes.ts`, 'src/auth/routes')
    code(`${framework}/auth-guard.ts`, 'src/auth/guard')
  }
  if (sql) {
    code(`prisma/db-${database}.ts`, 'src/db')
    code('prisma/prisma.config.ts', 'prisma.config')
    write(join(app, 'prisma/schema.prisma'), read('prisma/schema.prisma').replace('{{provider}}', database === 'postgres' ? 'postgresql' : 'mysql'))
    if (auth) code('prisma/users.ts', 'src/users')
  } else if (database === 'mongo') {
    code('mongo/db.ts', 'src/db')
    if (auth) code('mongo/users.ts', 'src/users')
  }

  const env = read('common/env').replace('{{databaseUrl}}', () => DATABASE_URLS[database] + config.name.replaceAll('-', '_'))
  write(join(app, '.env.example'), env.replace('{{jwtSecret}}', ''))
  write(join(app, '.env'), env.replace('{{jwtSecret}}', randomBytes(48).toString('base64url')))
  // npm leaves .gitignore files out of published packages, so the template has another name.
  write(join(target, '.gitignore'), read('common/gitignore'))
  write(join(target, 'README.md'), readme(config))
  write(join(target, '.github/workflows/ci.yml'), ciWorkflow(config))

  const scripts: Record<string, string> = typescript
    ? {
        dev: bun ? 'bun --watch src/index.ts' : 'tsx watch src/index.ts',
        build: 'tsc -p tsconfig.build.json',
        start: bun ? 'bun dist/index.js' : 'node dist/index.js',
        typecheck: 'tsc --noEmit',
      }
    : { dev: bun ? 'bun --watch src/index.js' : 'node --watch src/index.js', start: bun ? 'bun src/index.js' : 'node src/index.js' }
  if (sql) Object.assign(scripts, { 'db:generate': 'prisma generate', 'db:push': 'prisma db push', 'db:studio': 'prisma studio' })

  const { dependencies, devDependencies } = appDependencies(config)
  // npm and Yarn 1 do not understand "workspace:". "*" always picks the local package.
  const workspaceRange = config.packageManager === 'pnpm' || bun ? 'workspace:*' : '*'
  write(
    join(app, 'package.json'),
    json({
      name: monorepo ? `@${config.name}/api` : config.name,
      version: '0.1.0',
      private: true,
      type: 'module',
      engines: { node: '>=22.12.0' },
      scripts,
      dependencies: monorepo ? { [`@${config.name}/shared`]: workspaceRange, ...dependencies } : dependencies,
      ...(Object.keys(devDependencies).length > 0 && { devDependencies }),
    })
  )
  if (typescript) {
    write(join(app, 'tsconfig.json'), json({ compilerOptions: COMPILER_OPTIONS, include: ['src', ...(sql ? ['prisma.config.ts'] : [])] }))
    write(join(app, 'tsconfig.build.json'), json({ extends: './tsconfig.json', compilerOptions: { rootDir: 'src', outDir: 'dist' }, include: ['src'] }))
  }
  if (monorepo) writeMonorepo(target, config, write)
  if (config.packageManager === 'pnpm') write(join(target, 'pnpm-workspace.yaml'), pnpmSettings(config))
}

const WORKSPACES = ['apps/*', 'packages/*']

/** pnpm 11 stops until every package with an install script is allowed or refused. None of these need theirs. */
function pnpmSettings(config: ProjectConfig): string {
  const refused = [...(usesSql(config) ? ['prisma', '@prisma/engines'] : []), ...(config.language === 'typescript' ? ['esbuild'] : [])]
  const packages = config.type === 'monorepo' ? WORKSPACES : ['.']
  return `packages:\n${packages.map(p => `  - '${p}'\n`).join('')}${refused.length ? `\n# Install scripts that are not needed\nallowBuilds:\n${refused.map(p => `  '${p}': false\n`).join('')}` : ''}`
}

const COMPILER_OPTIONS = {
  target: 'ES2023',
  lib: ['ES2023'],
  module: 'NodeNext',
  moduleResolution: 'NodeNext',
  types: ['node'],
  strict: true,
  noUncheckedIndexedAccess: true,
  skipLibCheck: true,
  esModuleInterop: true,
  sourceMap: true,
}

function writeMonorepo(target: string, config: ProjectConfig, write: Write): void {
  const pm = config.packageManager
  const typescript = config.language === 'typescript'
  const sql = usesSql(config)
  const tasks = ['dev', 'start', ...(typescript ? ['build', 'typecheck'] : []), ...(sql ? ['db:generate', 'db:push'] : [])]
  write(
    join(target, 'package.json'),
    json({
      name: config.name,
      private: true,
      packageManager: `${pm}@${packageManagerVersion(pm) ?? FALLBACK_VERSIONS[pm]}`,
      scripts: Object.fromEntries(tasks.map(task => [task, `turbo run ${task}`])),
      devDependencies: versionsOf(['turbo']),
      ...(pm !== 'pnpm' && { workspaces: WORKSPACES }),
    })
  )
  write(
    join(target, 'turbo.json'),
    json({
      $schema: 'https://turbo.build/schema.json',
      tasks: {
        dev: { dependsOn: ['^build'], cache: false, persistent: true },
        build: { dependsOn: ['^build'], outputs: ['dist/**'] },
        typecheck: { dependsOn: ['^build'] },
        start: { dependsOn: ['build'], cache: false, persistent: true },
        ...(sql && { 'db:generate': { cache: false }, 'db:push': { cache: false } }),
      },
    })
  )

  const shared = join(target, 'packages/shared')
  const source = `/** Code that several apps use. Import it from "@${config.name}/shared". */
export function formatError(error${typescript ? ': unknown' : ''})${typescript ? ': string' : ''} {
  return error instanceof Error ? error.message : String(error)
}
`
  write(
    join(shared, 'package.json'),
    json({
      name: `@${config.name}/shared`,
      version: '0.1.0',
      private: true,
      type: 'module',
      exports: typescript ? { '.': { types: './dist/index.d.ts', default: './dist/index.js' } } : { '.': './src/index.js' },
      ...(typescript && { scripts: { build: 'tsc', typecheck: 'tsc --noEmit' }, devDependencies: versionsOf(['typescript', '@types/node']) }),
    })
  )
  write(join(shared, `src/index.${typescript ? 'ts' : 'js'}`), source)
  if (typescript) write(join(shared, 'tsconfig.json'), json({ compilerOptions: { ...COMPILER_OPTIONS, declaration: true, rootDir: 'src', outDir: 'dist' }, include: ['src'] }))
}

const runScript = (pm: string, script: string) => `${pm} run ${script}`

export function nextSteps(config: ProjectConfig): string[] {
  const pm = config.packageManager
  const env = config.type === 'monorepo' ? 'apps/api/.env' : '.env'
  return [
    `cd ${config.name}`,
    `${pm} install`,
    ...(config.database !== 'none' ? [`# Start your database and check DATABASE_URL in ${env}`] : []),
    ...(usesSql(config) ? [runScript(pm, 'db:generate'), runScript(pm, 'db:push')] : []),
    runScript(pm, 'dev'),
  ]
}

function readme(config: ProjectConfig): string {
  const env = config.type === 'monorepo' ? 'apps/api/.env' : '.env'
  const login = `
## Login

| Request | Send | You get |
|---|---|---|
| \`POST /auth/register\` | \`email\`, \`password\` (8 to 72 bytes), optional \`name\` | the user and tokens |
| \`POST /auth/login\` | \`email\`, \`password\` | the user and tokens |
| \`POST /auth/refresh\` | \`refreshToken\` | new tokens |
| \`GET /auth/me\` | header \`Authorization: Bearer <accessToken>\` | the user |

Passwords are stored as bcrypt hashes. Refresh tokens stay valid until they expire, so changing a password does not sign out other devices. Keep a list of tokens in the database if you need that.
`
  return `# ${config.name}

## Start

\`\`\`sh
${nextSteps(config).slice(1).join('\n')}
\`\`\`

The server runs on http://localhost:3000. \`GET /health\` shows whether it is up.

Settings are in \`${env}\`, which git ignores. Use different secrets in production.
${config.features.includes('auth') ? login : ''}`
}

function ciWorkflow(config: ProjectConfig): string {
  const pm = config.packageManager
  const setup = {
    npm: '',
    // In a monorepo the version comes from "packageManager" in package.json.
    pnpm: '      - uses: pnpm/action-setup@v4\n' + (config.type === 'monorepo' ? '' : '        with:\n          version: 11\n'),
    yarn: '      - run: corepack enable\n',
    bun: '      - uses: oven-sh/setup-bun@v2\n',
  }[pm]
  const scripts = [...(usesSql(config) ? ['db:generate'] : []), ...(config.language === 'typescript' ? ['typecheck', 'build'] : [])]
  return `name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
${setup}      - uses: actions/setup-node@v5
        with:
          node-version: 22
      - run: ${pm} install
${scripts.map(s => `      - run: ${runScript(pm, s)}\n`).join('')}`
}

/** Creates the first commit. Returns false when git is missing or has no name and email. */
export function createRepository(target: string): boolean {
  try {
    const git = (...args: string[]) => execFileSync('git', args, { cwd: target, stdio: 'ignore' })
    git('init', '-q')
    git('add', '-A')
    git('commit', '-qm', 'chore: create project')
    return true
  } catch {
    return false
  }
}
