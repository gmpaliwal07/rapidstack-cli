import { afterAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CHOICES, FEATURES, UserError, checkName, completeConfig, type Feature, type ProjectConfig } from '../src/config'
import { generateProject } from '../src/generate'
import { renderConditions } from '../src/template'

const root = join(import.meta.dir, '..')
const temp = mkdtempSync(join(tmpdir(), 'rapidstack-test-'))
afterAll(() => rmSync(temp, { recursive: true, force: true }))

const base: ProjectConfig = { name: 'my-api', type: 'standalone', framework: 'express', language: 'typescript', packageManager: 'bun', database: 'none', features: [] }
let count = 0
function generate(changes: Partial<ProjectConfig>) {
  const config = completeConfig({ ...base, ...changes })
  const dir = join(temp, String(count++))
  generateProject(dir, join(root, 'dist/templates'), config)
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name))
  return { dir, config, files, read: (path: string) => readFileSync(join(dir, path), 'utf8'), json: (path: string) => JSON.parse(readFileSync(join(dir, path), 'utf8')) }
}
const subsets = (items: readonly Feature[]): Feature[][] => items.reduce<Feature[][]>((all, item) => [...all, ...all.map(s => [...s, item])], [[]])

test('every combination creates valid code with all its imports', () => {
  let projects = 0
  for (const framework of CHOICES.framework)
    for (const language of CHOICES.language)
      for (const database of CHOICES.database)
        for (const features of subsets(FEATURES)) {
          if (features.includes('auth') && database === 'none') continue
          const p = generate({ framework, language, database, features })
          const pkg = p.json('package.json')
          const available = new Set([...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies ?? {})])
          for (const file of p.files.filter(f => /\.[jt]s$/.test(f))) {
            const source = readFileSync(file, 'utf8')
            expect(source).not.toMatch(/\/\/\?|#\?|\{\{/)
            // Throws if the code is not valid in its language.
            const imports = new Bun.Transpiler({ loader: file.endsWith('.ts') ? 'ts' : 'js' }).scanImports(source)
            for (const { path } of imports) {
              if (path.startsWith('.')) {
                const target = join(file, '..', language === 'typescript' ? path.replace(/\.js$/, '.ts') : path)
                if (!existsSync(target)) throw new Error(`${file} imports missing ${path} (${framework} ${database} ${features})`)
              } else {
                const name = path.startsWith('@') ? path.split('/').slice(0, 2).join('/') : path.split('/')[0]!
                if (!available.has(name)) throw new Error(`${file} needs ${name} (${framework} ${database} ${features})`)
              }
            }
          }
          projects++
        }
  expect(projects).toBe(2 * 2 * (8 + 3 * 16))
})

describe('secrets', () => {
  const p = generate({ database: 'postgres', features: ['auth'] })
  test('.env is ignored by git, and .env.example is not', () => {
    const git = (...args: string[]) => Bun.spawnSync(['git', ...args], { cwd: p.dir }).stdout.toString()
    git('init', '-q')
    git('add', '-A')
    const tracked = git('ls-files').split('\n')
    expect(tracked).toContain('.env.example')
    expect(tracked).toContain('.gitignore')
    expect(tracked).not.toContain('.env')
  })
  test('each project gets its own secret, and the example has none', () => {
    const secret = (text: string) => /^JWT_SECRET=(.*)$/m.exec(text)?.[1]
    expect(secret(p.read('.env'))!.length).toBeGreaterThanOrEqual(64)
    expect(secret(generate({ database: 'postgres', features: ['auth'] }).read('.env'))).not.toBe(secret(p.read('.env')))
    expect(secret(p.read('.env.example'))).toBe('')
  })
})

test.each(CHOICES.packageManager)('monorepo with %s', packageManager => {
  const p = generate({ type: 'monorepo', packageManager, database: 'mysql', features: ['logger'] })
  const range = p.json('apps/api/package.json').dependencies['@my-api/shared']
  expect(range).toBe(packageManager === 'npm' || packageManager === 'yarn' ? '*' : 'workspace:*')
  expect(existsSync(join(p.dir, 'pnpm-workspace.yaml'))).toBe(packageManager === 'pnpm')
  expect(p.json('package.json').packageManager).toStartWith(packageManager + '@')
  expect(existsSync(join(p.dir, 'apps/api/.env'))).toBe(true)
  expect(existsSync(join(p.dir, '.gitignore'))).toBe(true)
})

test('pnpm gets a decision for every install script', () => {
  const p = generate({ packageManager: 'pnpm', database: 'postgres' })
  expect(Bun.YAML.parse(p.read('pnpm-workspace.yaml'))).toEqual({ packages: ['.'], allowBuilds: { prisma: false, '@prisma/engines': false, esbuild: false } })
})

test('login needs a database', () => {
  expect(() => completeConfig({ ...base, features: ['auth'] })).toThrow(UserError)
  expect(completeConfig({ ...base, database: 'mongo', features: ['auth'] }).features).toContain('validation')
})

test('project names', () => {
  for (const ok of ['a', 'my-api', '2fast']) expect(checkName(ok)).toBeUndefined()
  for (const bad of ['', '-x', '../x', 'a b', 'A', 'a/b', '$(x)', 'a"b', '.']) expect(checkName(bad)).toBeString()
})

test('template conditions', () => {
  const flags = { a: true, b: false }
  expect(renderConditions('1\n//? a\n2\n//? b\n3\n//?\n//?\n#? !b\n4\n#?\n', flags)).toBe('1\n2\n4\n')
  expect(renderConditions('//? a | b\n1\n//?', flags)).toBe('1\n')
  for (const bad of ['//? a\n1', '//?', '//? typo\n//?']) expect(() => renderConditions(bad, flags)).toThrow()
})

describe('command line', () => {
  const cli = (...args: string[]) => {
    const r = Bun.spawnSync([process.execPath, join(root, 'dist/cli.js'), ...args], { cwd: temp, stdin: 'ignore' })
    return { code: r.exitCode, text: r.stdout.toString() + r.stderr.toString() }
  }
  test('creates a project without questions', () => {
    expect(cli('from-cli', '--yes', '--no-git', '--framework', 'fastify', '--features', 'none').code).toBe(0)
    expect(readFileSync(join(temp, 'from-cli/package.json'), 'utf8')).toContain('"fastify"')
    expect(cli('from-cli', '--yes')).toMatchObject({ code: 1, text: expect.stringContaining('already exists') })
  })
  test('explains mistakes', () => {
    for (const args of [['x', '--db', 'oracle', '-y'], ['../x', '-y'], ['x', '--nope'], ['x', 'y', '-y'], ['x', '-y', '--features', 'auth'], ['x']]) {
      const r = cli(...args)
      expect(r.code).toBe(1)
      expect(r.text).not.toContain('    at ')
    }
    expect(existsSync(join(temp, 'x'))).toBe(false)
  })
  test('version', () => expect(cli('--version').text.trim()).toBe(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version))
})
