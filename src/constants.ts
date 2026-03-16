export const PACKAGE_MANAGER_VERSIONS = {
  bun: 'bun@1.1.38',
  pnpm: 'pnpm@10.23.0',
  npm: 'npm@11.6.3',
  yarn: 'yarn@4.5.0',
} as const

export const FEATURE_DEPS = {
  framework: {
    express: {
      express: '^4.21.1',
      '@types/express': '^4.17.21',
    },
    fastify: {
      fastify: '^4.26.0',
    },
  },
  logger: {
    common: {},
    express: {
      pino: '^9.0.0',
      'pino-pretty': '^13.1.2',
    },
    fastify: {
      pino: '^9.0.0',
      'pino-pretty': '^13.1.2',
      'fastify-plugin': '^4.5.0',
    },
  },
  security: {
    common: {},
    express: {
      helmet: '^7.1.0',
      cors: '^2.8.5',
      '@types/cors': '^2.8.19',
      'express-rate-limit': '^7.1.5',
    },
    fastify: {
      '@fastify/helmet': '^11.1.1',
      '@fastify/cors': '^9.0.1',
      '@fastify/rate-limit': '^9.1.0',
    },
  },
  validation: {
    common: {
      zod: '^4.1.13',
    },
  },
  config: {
    common: {
      dotenv: '^16.4.5',
    },
  },
  auth: {
    common: {
      jsonwebtoken: '^9.0.2',
      bcryptjs: '^2.4.3',
      crypto: '^1.0.1',
      '@types/jsonwebtoken': '^9.0.6',
      '@types/bcryptjs': '^2.4.6',
    },
  },
  database: {
    postgres: {
      '@prisma/client': '^7.0.1',
      '@prisma/config': '^7.0.1',
      prisma: '^7.0.1',
      '@prisma/adapter-pg': '^7.0.1',
      '@types/pg': '^8.15.6',
      pg: '^8.16.3',
      '@prisma/client-runtime-utils': '^7.0.1',
    },
    mysql: {
      '@prisma/client': '^7.0.1',
      '@prisma/config': '^7.0.1',
      prisma: '^7.0.1',
      '@prisma/adapter-mariadb': '^7.0.1',
      mysql2: '^3.11.0',
      '@prisma/client-runtime-utils': '^7.0.1',
    },
    mongo: {
      mongoose: '^8.5.0',
    },
  },
} as const
