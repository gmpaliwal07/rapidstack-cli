import chalk from 'chalk'
import type { ProjectConfig } from '../prompts'

export function buildProjectStructure(config: ProjectConfig): string {
  const { type, language, framework, features, dbType } = config

  const isMonorepo = type === 'monorepo'
  const ext = language === 'javascript' ? 'js' : 'ts'
  const hasConfig = features.includes('config')
  const hasDB = config.askDb
  const isMongo = dbType === 'mongo'
  const isPostgres = dbType === 'postgres'

  let structure = ''

  if (isMonorepo) {
    // Monorepo apps/api/
    structure += `  ${chalk.yellow('apps/api/')}\n`
    structure += `    ${chalk.dim('├─')} src/\n`
    structure += `    ${chalk.dim('│   ├─')} controllers/    ${chalk.dim('(Business logic)')}\n`
    structure += `    ${chalk.dim('│   ├─')} services/       ${chalk.dim('(Data layer)')}\n`
    structure += `    ${chalk.dim('│   ├─')} routes/         ${chalk.dim('(API endpoints)')}\n`

    if (framework === 'express') {
      structure += `    ${chalk.dim('│   ├─')} middleware/     ${chalk.dim('(Auth, validation)')}\n`
    } else {
      structure += `    ${chalk.dim('│   ├─')} plugins/        ${chalk.dim('(Fastify plugins)')}\n`
    }

    structure += `    ${chalk.dim('│   ├─')} utils/          ${chalk.dim('(Helpers)')}\n`
    structure += `    ${chalk.dim('│   ├─')} types/          ${chalk.dim('(TypeScript types)')}\n`

    if (hasDB) {
      structure += `    ${chalk.dim('│   ├─')} db/             ${chalk.dim('(Database connection)')}\n`
      if (isMongo) {
        structure += `    ${chalk.dim('│   ├─')} models/         ${chalk.dim('(MongoDB models)')}\n`
      }
    }

    structure += `    ${chalk.dim('│   ├─')} app.${ext}\n`
    structure += `    ${chalk.dim('│   └─')} index.${ext}\n`

    if (hasConfig) {
      structure += `    ${chalk.dim('├─')} config/         ${chalk.dim('(Environment config)')}\n`
    }

    if (isPostgres) {
      structure += `    ${chalk.dim('├─')} prisma/         ${chalk.dim('(Database schema)')}\n`
    }

    structure += `    ${chalk.dim('├─')} tests/          ${chalk.dim('(Unit & integration)')}\n`
    structure += `    ${chalk.dim('└─')} package.json\n\n`

    // Monorepo packages/
    structure += `  ${chalk.yellow('packages/')}\n`
    structure += `    ${chalk.dim('├─')} eslint-config/   ${chalk.dim('(Shared linting)')}\n`
    structure += `    ${chalk.dim('├─')} typescript-config/ ${chalk.dim('(Shared tsconfig)')}\n`
    structure += `    ${chalk.dim('└─')} shared/          ${chalk.dim('(Shared utilities)')}\n`
  } else {
    // Standalone src/
    structure += `  ${chalk.yellow('src/')}\n`
    structure += `    ${chalk.dim('├─')} controllers/     ${chalk.dim('(Business logic)')}\n`
    structure += `    ${chalk.dim('├─')} services/        ${chalk.dim('(Data layer)')}\n`
    structure += `    ${chalk.dim('├─')} routes/          ${chalk.dim('(API endpoints)')}\n`

    if (framework === 'express') {
      structure += `    ${chalk.dim('├─')} middleware/      ${chalk.dim('(Auth, validation)')}\n`
    } else {
      structure += `    ${chalk.dim('├─')} plugins/         ${chalk.dim('(Fastify plugins)')}\n`
    }

    structure += `    ${chalk.dim('├─')} utils/           ${chalk.dim('(Helpers)')}\n`
    structure += `    ${chalk.dim('├─')} types/           ${chalk.dim('(TypeScript types)')}\n`

    if (hasDB) {
      structure += `    ${chalk.dim('├─')} db/              ${chalk.dim('(Database connection)')}\n`
      if (isMongo) {
        structure += `    ${chalk.dim('├─')} models/          ${chalk.dim('(MongoDB models)')}\n`
      }
    }

    structure += `    ${chalk.dim('├─')} app.${ext}\n`
    structure += `    ${chalk.dim('└─')} index.${ext}\n`

    if (hasConfig) {
      structure += `  ${chalk.yellow('config/')}\n`
      structure += `    ${chalk.dim('└─')} config.${ext}\n`
    }

    if (isPostgres) {
      structure += `  ${chalk.yellow('prisma/')}\n`
      structure += `    ${chalk.dim('└─')} schema.prisma\n`
    }

    structure += `  ${chalk.yellow('tests/')}\n`
    structure += `    ${chalk.dim('├─')} unit/\n`
    structure += `    ${chalk.dim('└─')} integration/\n`
  }

  return structure
}
