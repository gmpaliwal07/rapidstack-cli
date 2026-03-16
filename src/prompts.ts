import * as p from '@clack/prompts'
import path from 'path'
import fs from 'fs-extra'

export interface ProjectConfig {
  name: string
  type: 'standalone' | 'monorepo'
  framework: 'express' | 'fastify'
  language: 'typescript' | 'javascript'
  packageManager: 'bun' | 'pnpm' | 'npm' | 'yarn'
  dbType?: 'postgres' | 'mongo' | 'mysql'
  features: string[]
  askDb: boolean
}

function detectPackageManager(): 'bun' | 'pnpm' | 'npm' | 'yarn' {
  const userAgent = process.env.npm_config_user_agent || ''

  if (userAgent.includes('bun')) return 'bun'
  if (userAgent.includes('pnpm')) return 'pnpm'
  if (userAgent.includes('yarn')) return 'yarn'

  return 'npm'
}

export async function getUserInputs(): Promise<ProjectConfig> {
  const detectedPM = detectPackageManager()

  const ans = await p.group(
    {
      name: () =>
        p.text({
          message: 'Project name',
          placeholder: 'rapidstack-app',
          defaultValue: 'rapidstack-app',
          validate: val => {
            if (!val) return 'Project name is required'
            if (!/^[a-z0-9-]+$/.test(val)) {
              return 'Use lowercase letters, numbers, and hyphens only'
            }
            if (val.length > 214) {
              return 'Name too long (max 214 chars for npm)'
            }
            if (fs.existsSync(path.join(process.cwd(), val))) {
              return `"${val}" already exists`
            }
            return undefined
          },
        }),

      type: () =>
        p.select({
          message: 'Project type',
          initialValue: 'standalone',
          options: [
            { value: 'standalone', label: 'Standalone app' },
            { value: 'monorepo', label: 'Monorepo (Turborepo)' },
          ],
        }),

      framework: () =>
        p.select({
          message: 'Framework',
          initialValue: 'express',
          options: [
            { value: 'express', label: 'Express' },
            { value: 'fastify', label: 'Fastify (faster)' },
          ],
        }),

      language: () =>
        p.select({
          message: 'Language',
          initialValue: 'typescript',
          options: [
            { value: 'typescript', label: 'TypeScript' },
            { value: 'javascript', label: 'JavaScript' },
          ],
        }),

      packageManager: () =>
        p.select({
          message: 'Package manager',
          initialValue: detectedPM,
          options: [
            { value: 'bun', label: 'Bun (fastest)' },
            { value: 'pnpm', label: 'pnpm (efficient)' },
            { value: 'npm', label: 'npm (default)' },
            { value: 'yarn', label: 'Yarn (classic)' },
          ],
        }),

      askDb: () =>
        p.confirm({
          message: 'Do you want to configure a database?',
          initialValue: false,
        }),

      dbType: ({ results }) =>
        results.askDb === true
          ? p.select({
              message: 'Select database setup',
              initialValue: 'postgres',
              options: [
                { value: 'postgres', label: 'PostgreSQL' },
                { value: 'mongo', label: 'MongoDB' },
                { value: 'mysql', label: 'MySQL' },
              ],
            })
          : undefined,

      features: ({ results }) =>
        p.multiselect({
          message: 'Select features',
          options: [
            { value: 'config', label: '.env + config module', hint: 'Recommended' },
            { value: 'logger', label: 'Pino logger', hint: 'Recommended' },
            { value: 'security', label: 'Helmet + CORS + Rate limiting', hint: 'Recommended' },
            { value: 'validation', label: 'Zod validation middleware' },
            ...(results.askDb === true
              ? [{ value: 'auth', label: 'JWT Auth + Refresh tokens', hint: 'Requires database' }]
              : []),
          ],
          initialValues: ['config', 'logger'],
        }),
    },
    {
      onCancel: () => {
        p.cancel('Cancelled')
        process.exit(0)
      },
    }
  )

  return ans as ProjectConfig
}
