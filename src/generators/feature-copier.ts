import path from 'path'
import type { ProjectConfig } from '../prompts'
import fs from 'fs-extra'
import { FileOperationError, TemplateError } from '../core/errors'
import { renderRapidToFile, type RapidContext } from '../core/rapid-template'

export async function copyFeatures(
  projectDir: string,
  config: ProjectConfig,
  templatesDir: string
): Promise<void> {
  const targetAppDir = config.type === 'monorepo' ? path.join(projectDir, 'apps/api') : projectDir

  const context: RapidContext = {
    projectName: config.name,
    isMonorepo: config.type === 'monorepo',
    hasConfig: config.features.includes('config'),
    hasLogger: config.features.includes('logger'),
    hasSecurity: config.features.includes('security'),
    hasValidation: config.features.includes('validation'),
    hasAuth: config.features.includes('auth'),
    hasDatabase: config.askDb,
    framework: config.framework,
    language: config.language,
    dbType: config.dbType,
    packageManager: config.packageManager,
  }

  try {
    if (config.features.includes('config')) {
      await copyConfigFeature(templatesDir, targetAppDir, context)
    }

    if (config.features.includes('logger')) {
      await copyLoggerFeature(templatesDir, targetAppDir, context)
    }

    if (config.features.includes('security')) {
      await copySecurityFeature(templatesDir, targetAppDir, config.framework, context)
    }

    if (config.features.includes('validation')) {
      await copyValidationFeature(templatesDir, targetAppDir, config.framework, context)
    }

    if (config.askDb) {
      const dbType = config.dbType
      switch (dbType) {
        case 'postgres':
          await copyDatabaseFeature(templatesDir, targetAppDir, 'postgres', context)
          break
        case 'mongo':
          await copyDatabaseFeature(templatesDir, targetAppDir, 'mongo', context)
          break
        case 'mysql':
          await copyDatabaseFeature(templatesDir, targetAppDir, 'mysql', context)
          break
        default:
          break
      }
    }

    if (config.features.includes('auth')) {
      await copyAuthFeature(templatesDir, targetAppDir, config.framework, context)
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('copy features', targetAppDir, error)
    }
    throw error
  }
}

async function copyConfigFeature(
  templatesDir: string,
  targetAppDir: string,
  context: RapidContext
) {
  const configFeature = path.join(templatesDir, 'features/config')

  try {
    const envSrc = path.join(configFeature, '.env.example')
    if (await fs.pathExists(envSrc)) {
      await fs.copy(envSrc, path.join(targetAppDir, '.env.example'))
    } else {
      throw new TemplateError('config', '.env.example not found in template')
    }

    const configTemplateSrc = path.join(configFeature, 'config.ts.rapid')
    if (await fs.pathExists(configTemplateSrc)) {
      await fs.ensureDir(path.join(targetAppDir, 'config'))
      const ext = context.language === 'typescript' ? 'ts' : 'js'
      await renderRapidToFile(
        configTemplateSrc,
        context,
        path.join(targetAppDir, `config/config.${ext}`)
      )
    } else {
      throw new TemplateError('config', 'config.ts.rapid not found in template')
    }
  } catch (error) {
    if (error instanceof TemplateError) throw error
    if (error instanceof Error) {
      throw new FileOperationError('copy config feature', configFeature, error)
    }
    throw error
  }
}

async function copyLoggerFeature(
  templatesDir: string,
  targetAppDir: string,
  context: RapidContext
) {
  const loggerSrc = path.join(templatesDir, 'features/logger/logger.ts.rapid')
  const ext = context.language === 'typescript' ? 'ts' : 'js'

  if (!(await fs.pathExists(loggerSrc))) {
    throw new TemplateError('logger', 'logger.ts.rapid not found')
  }

  await fs.ensureDir(path.join(targetAppDir, 'src/utils'))
  await renderRapidToFile(loggerSrc, context, path.join(targetAppDir, `src/utils/logger.${ext}`))
}
async function copySecurityFeature(
  templatesDir: string,
  targetAppDir: string,
  framework: string,
  context: RapidContext
) {
  const ext = context.language === 'typescript' ? 'ts' : 'js'

  let srcPath: string

  if (framework === 'express') {
    srcPath = path.join(templatesDir, 'express/standalone/src/middleware/security.ts.rapid')
  } else {
    srcPath = path.join(templatesDir, 'fastify/standalone/src/plugins/security.ts.rapid')
  }

  if (!(await fs.pathExists(srcPath))) {
    throw new TemplateError('security', `${framework} security.ts.rapid not found`)
  }

  const destDir = framework === 'express' ? 'src/middleware' : 'src/plugins'
  await fs.ensureDir(path.join(targetAppDir, destDir))

  await renderRapidToFile(srcPath, context, path.join(targetAppDir, `${destDir}/security.${ext}`))
}
async function copyValidationFeature(
  templatesDir: string,
  targetAppDir: string,
  framework: string,
  context: RapidContext
) {
  const ext = context.language === 'typescript' ? 'ts' : 'js'
  const srcPath = path.join(
    templatesDir,
    `${framework}/standalone/src/validation/validate.ts.rapid`
  )

  if (!(await fs.pathExists(srcPath))) {
    throw new TemplateError('validation', `${framework} validate.ts.rapid not found`)
  }

  await fs.ensureDir(path.join(targetAppDir, 'src/utils'))
  await renderRapidToFile(srcPath, context, path.join(targetAppDir, `src/utils/validate.${ext}`))
}

async function copyDatabaseFeature(
  templatesDir: string,
  targetAppDir: string,
  dbType: 'postgres' | 'mongo' | 'mysql',
  context: RapidContext
) {
  const dbFeatureRoot = path.join(templatesDir, 'features/database')
  const ext = context.language === 'typescript' ? 'ts' : 'js'

  try {
    switch (dbType) {
      case 'postgres':
      case 'mysql': {
        const sharedSchemaRapid = path.join(dbFeatureRoot, 'schema.prisma.rapid')
        if (!(await fs.pathExists(sharedSchemaRapid))) {
          throw new TemplateError('database', 'schema.prisma.rapid not found')
        }
        await fs.ensureDir(path.join(targetAppDir, 'prisma'))
        await renderRapidToFile(
          sharedSchemaRapid,
          context,
          path.join(targetAppDir, 'prisma/schema.prisma')
        )

        const configRapid = path.join(dbFeatureRoot, 'prisma.config.ts.rapid')
        if (await fs.pathExists(configRapid)) {
          await renderRapidToFile(
            configRapid,
            context,
            path.join(targetAppDir, `prisma.config.${ext}`)
          )
        }

        const postgresDbIndexRapid = path.join(dbFeatureRoot, 'index.ts.rapid')

        if (!(await fs.pathExists(postgresDbIndexRapid))) {
          throw new TemplateError('database', 'postgres/src/db/index.ts.rapid not found')
        }

        await fs.ensureDir(path.join(targetAppDir, 'src/db'))
        await renderRapidToFile(
          postgresDbIndexRapid,
          context,
          path.join(targetAppDir, `src/db/index.${ext}`)
        )

        const devDbSrc = path.join(dbFeatureRoot, 'dev.db.ts.rapid')
        if (!(await fs.pathExists(devDbSrc))) {
          throw new TemplateError('database', 'dev.db.ts.rapid not found')
        }
        await fs.ensureDir(path.join(targetAppDir, 'src/db'))
        await renderRapidToFile(devDbSrc, context, path.join(targetAppDir, `src/db/dev.${ext}`))
        break
      }
      case 'mongo':
        const mongooseRapid = path.join(dbFeatureRoot, 'mongo/mongoose.ts.rapid')
        if (await fs.pathExists(mongooseRapid)) {
          await fs.ensureDir(path.join(targetAppDir, 'src/db'))
          await renderRapidToFile(
            mongooseRapid,
            context,
            path.join(targetAppDir, `src/db/mongoose.${ext}`)
          )
        }

        const userModelRapid = path.join(dbFeatureRoot, 'mongo/model/user.model.ts.rapid')
        if (await fs.pathExists(userModelRapid)) {
          await fs.ensureDir(path.join(targetAppDir, 'src/models'))
          await renderRapidToFile(
            userModelRapid,
            context,
            path.join(targetAppDir, `src/models/user.model.${ext}`)
          )
        }
        break

      default:
        break
    }
  } catch (error) {
    if (error instanceof TemplateError) throw error
    if (error instanceof Error) {
      throw new FileOperationError('copy database', dbFeatureRoot, error)
    }
    throw error
  }
}

async function copyAuthFeature(
  templatesDir: string,
  targetAppDir: string,
  framework: string,
  context: RapidContext
) {
  const ext = context.language === 'typescript' ? 'ts' : 'js'

  try {
    switch (framework) {
      case 'express': {
        const authTemplatesBase = path.join(templatesDir, 'express/standalone/src')

        const routesRapid = path.join(authTemplatesBase, 'auth/routes.ts.rapid')
        if (await fs.pathExists(routesRapid)) {
          await fs.ensureDir(path.join(targetAppDir, 'src/routes'))
          await renderRapidToFile(
            routesRapid,
            context,
            path.join(targetAppDir, `src/routes/auth.routes.${ext}`)
          )
        } else {
          throw new TemplateError('auth', 'Express auth/routes.ts.rapid not found')
        }

        const authMwRapid = path.join(authTemplatesBase, 'middleware/auth.ts.rapid')
        if (await fs.pathExists(authMwRapid)) {
          await fs.ensureDir(path.join(targetAppDir, 'src/middleware'))
          await renderRapidToFile(
            authMwRapid,
            context,
            path.join(targetAppDir, `src/middleware/auth.${ext}`)
          )
        }

        break
      }

      case 'fastify': {
        const authTemplatesBase = path.join(templatesDir, 'fastify/standalone/src')

        const routesRapid = path.join(authTemplatesBase, 'auth/routes.ts.rapid')
        if (await fs.pathExists(routesRapid)) {
          await fs.ensureDir(path.join(targetAppDir, 'src/routes'))
          await renderRapidToFile(
            routesRapid,
            context,
            path.join(targetAppDir, `src/routes/auth.routes.${ext}`)
          )
        } else {
          throw new TemplateError('auth', 'Fastify auth/routes.ts.rapid not found')
        }

        const authPluginRapid = path.join(authTemplatesBase, 'plugins/authenticate.ts.rapid')
        if (await fs.pathExists(authPluginRapid)) {
          await fs.ensureDir(path.join(targetAppDir, 'src/plugins'))
          await renderRapidToFile(
            authPluginRapid,
            context,
            path.join(targetAppDir, `src/plugins/authenticate.${ext}`)
          )
        }

        break
      }

      default:
        break
    }

    const jwtSrc = path.join(templatesDir, 'features/auth/jwt.ts.rapid')
    if (!(await fs.pathExists(jwtSrc))) {
      throw new TemplateError('auth', 'jwt.ts.rapid not found')
    }
    await fs.ensureDir(path.join(targetAppDir, 'src/utils'))
    await renderRapidToFile(jwtSrc, context, path.join(targetAppDir, `src/utils/jwt.${ext}`))
  } catch (error) {
    if (error instanceof TemplateError) throw error
    if (error instanceof Error) {
      throw new FileOperationError('copy auth', templatesDir, error)
    }
    throw error
  }
}
