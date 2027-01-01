export const CHOICES = {
  type: ['standalone', 'monorepo'],
  framework: ['express', 'fastify'],
  language: ['typescript', 'javascript'],
  packageManager: ['npm', 'pnpm', 'yarn', 'bun'],
  database: ['none', 'postgres', 'mysql', 'mongo'],
} as const

export const FEATURES = ['logger', 'security', 'validation', 'auth'] as const
export type Feature = (typeof FEATURES)[number]

export interface ProjectConfig {
  name: string
  type: (typeof CHOICES.type)[number]
  framework: (typeof CHOICES.framework)[number]
  language: (typeof CHOICES.language)[number]
  packageManager: (typeof CHOICES.packageManager)[number]
  database: (typeof CHOICES.database)[number]
  features: Feature[]
}

/** An error caused by the user's input, shown without a stack trace. */
export class UserError extends Error {}

export function checkName(name: string): string | undefined {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return 'Use lowercase letters, numbers and hyphens, starting with a letter or number'
  if (name.length > 100) return 'Use at most 100 characters'
  return undefined
}

export const usesSql = (config: ProjectConfig) => config.database === 'postgres' || config.database === 'mysql'

/** Login needs somewhere to store users, and checked input. */
export function completeConfig(config: ProjectConfig): ProjectConfig {
  const features = new Set(config.features)
  if (features.has('auth')) {
    if (config.database === 'none') throw new UserError('Login needs a database. Choose postgres, mysql or mongo')
    features.add('validation')
  }
  return { ...config, features: FEATURES.filter(f => features.has(f)) }
}
