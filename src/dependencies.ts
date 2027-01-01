import { usesSql, type ProjectConfig } from './config'

const VERSIONS = {
  '@fastify/cors': '^11.4.3',
  '@fastify/helmet': '^13.2.1',
  '@fastify/rate-limit': '^11.3.1',
  '@prisma/adapter-mariadb': '^7.10.1',
  '@prisma/adapter-pg': '^7.10.1',
  '@prisma/client': '^7.10.1',
  '@types/cors': '^2.8.19',
  '@types/express': '^5.0.6',
  '@types/jsonwebtoken': '^9.0.10',
  '@types/node': '^22.19.0',
  bcryptjs: '^3.0.3',
  cors: '^2.8.6',
  dotenv: '^17.2.3',
  express: '^5.3.0',
  'express-rate-limit': '^8.7.6',
  fastify: '^5.12.10',
  'fastify-plugin': '^5.1.0',
  helmet: '^8.1.0',
  jsonwebtoken: '^9.0.3',
  mongoose: '^8.20.0',
  pino: '^10.4.0',
  'pino-pretty': '^13.2.0',
  prisma: '^7.10.1',
  tsx: '^4.23.0',
  turbo: '^2.11.0',
  typescript: '^5.9.3',
  zod: '^4.6.7',
} as const
type Name = keyof typeof VERSIONS

export const versionsOf = (names: Name[]) => Object.fromEntries([...new Set(names)].sort().map(name => [name, VERSIONS[name]]))

export function appDependencies(config: ProjectConfig) {
  const { features, packageManager } = config
  const express = config.framework === 'express'
  const typescript = config.language === 'typescript'

  const runtime: Name[] = ['dotenv', config.framework]
  const dev: Name[] = []
  if (features.includes('logger')) {
    runtime.push('pino')
    dev.push('pino-pretty')
  }
  if (features.includes('security')) {
    if (express) runtime.push('helmet', 'cors', 'express-rate-limit')
    else runtime.push('@fastify/helmet', '@fastify/cors', '@fastify/rate-limit', 'fastify-plugin')
  }
  if (features.includes('validation')) runtime.push('zod')
  if (features.includes('auth')) runtime.push('bcryptjs', 'jsonwebtoken')
  if (usesSql(config)) {
    runtime.push('@prisma/client', config.database === 'postgres' ? '@prisma/adapter-pg' : '@prisma/adapter-mariadb')
    dev.push('prisma')
  }
  if (config.database === 'mongo') runtime.push('mongoose')
  if (typescript) {
    dev.push('typescript', '@types/node')
    if (packageManager !== 'bun') dev.push('tsx')
    if (express) dev.push('@types/express')
    if (express && features.includes('security')) dev.push('@types/cors')
    if (features.includes('auth')) dev.push('@types/jsonwebtoken')
  }
  return { dependencies: versionsOf(runtime), devDependencies: versionsOf(dev) }
}
