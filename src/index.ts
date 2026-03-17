import chalk from 'chalk'
import * as p from '@clack/prompts'
import path from 'path'
import { execSync } from 'child_process'
import { fileURLToPath } from 'url'
import { getUserInputs } from './prompts'
import { validatePackageManager, validateProject } from './validator'
import { createStructure } from './generators/structure-generator'
import { copyFeatures } from './generators/feature-copier'
import { generateApp } from './generators/app-generator'
import { generateIndex } from './generators/index-generator'
import { transformToJavaScript } from './transformers/js-transformer'
import { updateScripts } from './transformers/script-updater'
import { updateDeps } from './utils/package-manager'
import { replacePlaceholders } from './utils/template'
import { buildProjectStructure } from './utils/structure-builder'
import fs from 'fs-extra'
import boxen from 'boxen'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const pkgPath = path.join(__dirname, '../package.json')
const pkgJson = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))

const cliName = 'rapidstack-cli'
const version = pkgJson.version
const args = process.argv.slice(2)
const templatesDir = path.join(__dirname, '../templates')

if (args.includes('-v') || args.includes('--version')) {
  console.log(`${cliName} v${version}`)
  process.exit(0)
}

if (args.includes('-h') || args.includes('--help')) {
  console.log(`
${chalk.bold.cyan('RapidStack')} ${chalk.dim(`v${version}`)}

${chalk.bold('Usage:')}
  ${chalk.cyan(`npx ${cliName}`)}           
  ${chalk.cyan(`bunx ${cliName}`)}             
  ${chalk.cyan(`pnpm dlx ${cliName}`)}       
  ${chalk.cyan(`yarn dlx ${cliName}`)}        

${chalk.bold('Options:')}
  ${chalk.cyan('-h, --help')}     
  ${chalk.cyan('-v, --version')}   

${chalk.bold('Examples:')}
  npx ${cliName}
  npx ${cliName} --version
`)
  process.exit(0)
}

function logValidation(validate: any) {
  for (const wrn of validate.warnings) p.log.warn(chalk.yellow(wrn))
  for (const err of validate.errors) p.log.error(chalk.red(` ${err}`))
}

const commands: Record<string, Record<string, string>> = {
  bun: {
    install: 'bun install',
    dev: 'bun dev',
    dbGenerate: 'bun db:generate',
    dbPush: 'bun db:push',
  },
  pnpm: {
    install: 'pnpm install',
    dev: 'pnpm dev',
    dbGenerate: 'pnpm db:generate',
    dbPush: 'pnpm db:push',
  },
  npm: {
    install: 'npm install',
    dev: 'npm run dev',
    dbGenerate: 'npm run db:generate',
    dbPush: 'npm run db:push',
  },
  yarn: {
    install: 'yarn install',
    dev: 'yarn dev',
    dbGenerate: 'yarn db:generate',
    dbPush: 'yarn db:push',
  },
}

async function createWorkspaceConfig(projectDir: string, config: any) {
  if (config.type === 'monorepo' && config.packageManager === 'pnpm') {
    const workspaceContent = `packages:
  - 'apps/*'
  - 'packages/*'
`
    await fs.writeFile(path.join(projectDir, 'pnpm-workspace.yaml'), workspaceContent)
  }
}

async function initGit(projectDir: string): Promise<boolean> {
  try {
    execSync(`git init -q "${projectDir}"`, { stdio: 'ignore' })
    execSync(`git -C "${projectDir}" add .`, { stdio: 'ignore' })
    execSync(`git -C "${projectDir}" commit -qm "chore: initial commit via RapidStack"`, { stdio: 'ignore' })
    return true
  } catch {
    p.log.warn(chalk.yellow('Git initialization failed (git may not be installed or accessible).'))
    return false
  }
}

async function main() {
  p.intro(
    boxen(
      `${chalk.bold.cyan('RapidStack')} — ${chalk.whiteBright('Production Node.js Boilerplate')}\n` +
      `${chalk.gray('Fast | Modular | Secure')}`,
      {
        padding: 1,
        margin: 1,
        borderStyle: 'round',
        borderColor: 'blue',
        align: 'center',
      }
    )
  )

  const config = await getUserInputs()
  const validate = await validateProject(config)

  logValidation(validate)

  if (!validate.valid) {
    p.outro(chalk.red('Please fix the errors above and try again'))
    process.exit(1)
  }

  await validatePackageManager(config.packageManager)

  const s = p.spinner()
  s.start('Generating project...')
  const projectDir = path.resolve(process.cwd(), config.name)

  try {
    await createStructure(projectDir, config, templatesDir)
    await createWorkspaceConfig(projectDir, config)
    await copyFeatures(projectDir, config, templatesDir)
    await generateApp(projectDir, config, templatesDir)
    await generateIndex(projectDir, config, templatesDir)
    await updateDeps(projectDir, config)

    if (config.language === 'javascript') {
      await transformToJavaScript(projectDir, config)
    }

    await updateScripts(projectDir, config)
    await replacePlaceholders(projectDir, config)

    const gitInitialized = await initGit(projectDir)
    s.stop(chalk.green('✓ Project created successfully!'))

    showNextSteps(config, gitInitialized)
  } catch (error) {
    s.stop(chalk.red('Failed to create project!'))
    if (error instanceof Error) p.log.error(chalk.red(error.message))
    const shouldCleanup = await p.confirm({
      message: 'Do you want to remove the partially created project?',
    })
    if (shouldCleanup)
      await fs.remove(projectDir).catch(() => p.log.warn(chalk.yellow('Cleanup failed.')))
    process.exit(1)
  }
}

function showNextSteps(config: any, gitInitialized: boolean) {
  const { name, type, framework, language, packageManager, dbType } = config
  const cmdSet = commands[packageManager] || commands.npm
  const isMonorepo = type === 'monorepo'
  const hasDatabase = config.askDb && dbType

  const dbDisplayName =
    {
      postgres: 'PostgreSQL (Prisma)',
      mongo: 'MongoDB (Mongoose)',
      mysql: 'MySQL (Prisma)',
    }[dbType as string] || 'None'

  p.outro(`
${chalk.bold.green(name)} is ready! 🚀${gitInitialized ? '' : chalk.yellow(' (git not initialized)')}

${chalk.cyan('Next steps:')}
  ${chalk.dim('1.')} cd ${name}
  ${chalk.dim('2.')} ${cmdSet.install}
  ${hasDatabase
      ? `${chalk.dim('3.')} Set up your database URL in .env
  ${chalk.dim('4.')} ${cmdSet.dbGenerate}
  ${chalk.dim('5.')} ${cmdSet.dbPush}
  ${chalk.dim('6.')} ${cmdSet.dev}`
      : `${chalk.dim('3.')} ${cmdSet.dev}`
    }

${chalk.dim('Project Summary:')}
  • Framework: ${framework === 'express' ? 'Express' : 'Fastify'}
  • Language: ${language === 'typescript' ? 'TypeScript' : 'JavaScript'}
  • Package Manager: ${packageManager.toUpperCase()}
  • Architecture: ${isMonorepo ? 'Monorepo (Turborepo)' : 'Standalone'}
  ${hasDatabase ? `• Database: ${dbDisplayName}` : ''}

${chalk.dim('Structure:')}
${buildProjectStructure(config)}
`)
}

main().catch(err => {
  console.error(chalk.red('Unexpected error:'), err)
  process.exit(1)
})