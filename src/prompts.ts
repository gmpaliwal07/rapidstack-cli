import * as p from '@clack/prompts'
import { existsSync } from 'node:fs'
import { checkName, type Feature, type ProjectConfig } from './config'

const pick = <T extends string>(message: string, options: { value: T; label: string; hint?: string }[], initialValue: T) =>
  p.select({ message, initialValue, options: options as any }) as Promise<T>

/** Asks only for what was not given on the command line. */
export async function askMissing(given: Partial<ProjectConfig>, packageManager: ProjectConfig['packageManager']): Promise<ProjectConfig> {
  const answers = await p.group(
    {
      name: async () =>
        given.name ??
        p.text({
          message: 'Project name',
          placeholder: 'my-api',
          defaultValue: 'my-api',
          validate: value => {
            const name = value || 'my-api'
            return checkName(name) ?? (existsSync(name) ? `"${name}" already exists` : undefined)
          },
        }),
      type: async () =>
        given.type ?? pick('Project type', [{ value: 'standalone', label: 'One app' }, { value: 'monorepo', label: 'Monorepo', hint: 'Turborepo' }], 'standalone'),
      framework: async () =>
        given.framework ?? pick('Framework', [{ value: 'express', label: 'Express' }, { value: 'fastify', label: 'Fastify' }], 'express'),
      language: async () =>
        given.language ?? pick('Language', [{ value: 'typescript', label: 'TypeScript' }, { value: 'javascript', label: 'JavaScript' }], 'typescript'),
      packageManager: async () =>
        given.packageManager ?? pick('Package manager', (['npm', 'pnpm', 'yarn', 'bun'] as const).map(value => ({ value, label: value })), packageManager),
      database: async () =>
        given.database ??
        pick(
          'Database',
          [
            { value: 'none', label: 'None' },
            { value: 'postgres', label: 'PostgreSQL', hint: 'Prisma' },
            { value: 'mysql', label: 'MySQL', hint: 'Prisma' },
            { value: 'mongo', label: 'MongoDB', hint: 'Mongoose' },
          ],
          'none'
        ),
      features: async ({ results }) =>
        given.features ??
        p.multiselect({
          message: 'Features (space to select, enter to confirm)',
          required: false,
          initialValues: ['logger', 'security'] as Feature[],
          options: [
            { value: 'logger' as Feature, label: 'Logging', hint: 'Pino' },
            { value: 'security' as Feature, label: 'Security headers, CORS and rate limits' },
            { value: 'validation' as Feature, label: 'Input validation', hint: 'Zod' },
            ...(results.database !== 'none' ? [{ value: 'auth' as Feature, label: 'Login', hint: 'email, password and JWT' }] : []),
          ],
        }),
    },
    {
      onCancel: () => {
        p.cancel('Cancelled. Nothing was created.')
        process.exit(0)
      },
    }
  )
  return answers as ProjectConfig
}
