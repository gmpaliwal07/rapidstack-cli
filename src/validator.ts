import * as p from '@clack/prompts'
import type { ProjectConfig } from './prompts'
import path from 'path'
import fs from 'fs-extra'

export type ValidationResult = {
  valid: boolean
  errors: string[]
  warnings: string[]
}

export async function validatePackageManager(pm: string): Promise<void> {
  if (pm === 'bun') return

  try {
    const proc = Bun.spawn([pm, '--version'], {
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...process.env, PATH: process.env.PATH || '' },
    })
    const exitCode = await proc.exited
    if (exitCode === 0) return
    throw new Error(`${pm} returned exit code ${exitCode}`)
  } catch {
    const installInstructions: Record<string, string> = {
      pnpm: 'npm install -g pnpm\nor: corepack enable && corepack prepare pnpm@latest --activate',
      npm: 'npm should be pre-installed with Node.js',
      yarn: 'npm install -g yarn\nor: corepack enable && corepack prepare yarn@stable --activate',
    }

    p.log.warn(`
 Could not verify ${pm} installation.
If ${pm} is not installed, install it with:
  ${installInstructions[pm] || `npm install -g ${pm}`}
The project will be generated, but you'll need ${pm} to install dependencies.
`)

    const shouldContinue = await p.confirm({
      message: 'Continue generating the project?',
      initialValue: true,
    })
    if (!shouldContinue) {
      p.cancel('Project generation cancelled')
      process.exit(0)
    }
  }
}

export async function validateProject(config: ProjectConfig): Promise<ValidationResult> {
  const errors: string[] = []
  const warnings: string[] = []

  if (!/^[a-z0-9-]+$/.test(config.name)) errors.push('Project name contains invalid characters')

  const projectPath = path.join(process.cwd(), config.name)
  if (await fs.pathExists(projectPath)) errors.push(`"${config.name}" already exists`)

  if (config.features.includes('auth') && !config.askDb)
    errors.push('Auth feature requires a database to be configured')

  try {
    await fs.access(process.cwd(), fs.constants.W_OK)
  } catch {
    errors.push('No write permission in current directory')
  }

  const majorNode = parseInt(process.versions.node.split('.')[0])
  if (majorNode < 18) errors.push(`Node.js 18+ required (you have ${process.versions.node})`)

  if (config.packageManager === 'bun' && config.type === 'monorepo') {
    warnings.push('Bun workspaces are experimental. Consider using pnpm.')
  }

  return { valid: errors.length === 0, errors, warnings }
}
