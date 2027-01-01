import * as p from '@clack/prompts'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { CHOICES, FEATURES, UserError, checkName, completeConfig, type Feature, type ProjectConfig } from './config'
import { createRepository, generateProject, nextSteps, packageManagerVersion } from './generate'
import { askMissing } from './prompts'

const root = fileURLToPath(new URL('..', import.meta.url))
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const HELP = `rapidstack-cli ${version}: create a ready-to-run Node.js API

Usage:
  npx rapidstack-cli [name] [options]
  bunx rapidstack-cli [name] [options]

Options:
  --type <${CHOICES.type.join('|')}>
  --framework <${CHOICES.framework.join('|')}>
  --language <${CHOICES.language.join('|')}>
  --pm <${CHOICES.packageManager.join('|')}>
  --db <${CHOICES.database.join('|')}>
  --features <list>    any of ${FEATURES.join(',')} or none
  -y, --yes            use the defaults for everything you did not give
  --no-git             do not create a git repository
  -h, --help
  -v, --version

Without options, it asks you.

Example:
  npx rapidstack-cli my-api --db postgres --features logger,security,auth --yes`

/** npm, pnpm, Yarn and Bun name themselves when they start a package. */
function detectPackageManager(): ProjectConfig['packageManager'] {
  const starter = process.env.npm_config_user_agent ?? ''
  return CHOICES.packageManager.find(name => starter.startsWith(name + '/')) ?? 'npm'
}

function oneOf<T extends string>(option: string, value: string | undefined, allowed: readonly T[]): T | undefined {
  if (value === undefined || allowed.includes(value as T)) return value as T | undefined
  throw new UserError(`${option} must be one of: ${allowed.join(', ')}`)
}

function readOptions() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        type: { type: 'string' },
        framework: { type: 'string' },
        language: { type: 'string' },
        pm: { type: 'string' },
        db: { type: 'string' },
        features: { type: 'string' },
        yes: { type: 'boolean', short: 'y' },
        'no-git': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    })
  } catch (error) {
    throw new UserError((error as Error).message)
  }
}

function readFeatures(value: string | undefined): Feature[] | undefined {
  if (value === undefined) return undefined
  if (value === 'none') return []
  return value.split(',').map(name => oneOf('--features', name.trim(), FEATURES)!)
}

async function main(): Promise<void> {
  const { values, positionals } = readOptions()
  if (values.help) return console.log(HELP)
  if (values.version) return console.log(version)
  if (positionals.length > 1) throw new UserError(`Unexpected argument: ${positionals[1]}`)

  const given: Partial<ProjectConfig> = {
    name: positionals[0],
    type: oneOf('--type', values.type, CHOICES.type),
    framework: oneOf('--framework', values.framework, CHOICES.framework),
    language: oneOf('--language', values.language, CHOICES.language),
    packageManager: oneOf('--pm', values.pm, CHOICES.packageManager),
    database: oneOf('--db', values.db, CHOICES.database),
    features: readFeatures(values.features),
  }
  const known = Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined))
  const defaults: ProjectConfig = {
    name: 'my-api',
    type: 'standalone',
    framework: 'express',
    language: 'typescript',
    packageManager: detectPackageManager(),
    database: 'none',
    features: ['logger', 'security'],
  }
  if (!values.yes && !process.stdin.isTTY) throw new UserError('Nobody can answer questions here. Add --yes to use the defaults')

  p.intro('RapidStack')
  const config = completeConfig(values.yes ? { ...defaults, ...known } : await askMissing(known, defaults.packageManager))
  const problem = checkName(config.name)
  if (problem) throw new UserError(`Project name: ${problem}`)
  const target = resolve(config.name)
  if (existsSync(target)) throw new UserError(`"${config.name}" already exists`)

  try {
    generateProject(target, join(root, 'dist/templates'), config)
  } catch (error) {
    // The folder did not exist before, so everything in it was created here.
    rmSync(target, { recursive: true, force: true })
    throw error
  }
  p.log.success(`Created ${config.name}`)
  if (!values['no-git'] && !createRepository(target)) p.log.warn('No git commit was made. Check that git is installed and that your name and email are set.')
  if (!packageManagerVersion(config.packageManager)) p.log.warn(`${config.packageManager} was not found. Install it before you continue.`)
  p.outro(`Next steps:\n\n${nextSteps(config).map(step => `   ${step}`).join('\n')}\n`)
}

main().catch(error => {
  if (error instanceof UserError) p.log.error(error.message)
  else console.error(error)
  process.exitCode = 1
})
