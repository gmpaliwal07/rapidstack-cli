import path from 'path'
import fs from 'fs-extra'
import type { ProjectConfig } from '../prompts'
import { FileOperationError, TemplateError } from '../core/errors'
import {
  copyTemplateFiles,
  createCIStructure,
  createEslintConfigPackage,
  createSharedPackage,
  createTypeScriptConfigPackage,
} from './workspace-generators'

export async function createStructure(
  projectDir: string,
  config: ProjectConfig,
  templatesDir: string
): Promise<void> {
  try {
    await fs.ensureDir(projectDir)

    if (config.type === 'monorepo') {
      await createMonorepoStructure(projectDir, config, templatesDir)
    } else {
      await createStandaloneStructure(projectDir, config, templatesDir)
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create structure', projectDir, error)
    }
    throw error
  }
}

async function createMonorepoStructure(
  projectDir: string,
  config: ProjectConfig,
  templatesDir: string
): Promise<void> {
  const baseDir = path.join(templatesDir, 'base')

  if (await fs.pathExists(baseDir)) {
    await fs.copy(baseDir, projectDir)
  } else {
    throw new TemplateError('base', 'base directory not found in template')
  }

  const apiDir = path.join(projectDir, 'apps/api')

  await createAppStructure(apiDir, config)
  await createPackagesStructure(projectDir, config)
  await createCIStructure(projectDir, config)
  const templatePath = path.join(templatesDir, config.framework, 'apps/api')
  await copyTemplateFiles(templatePath, apiDir)
}

async function createStandaloneStructure(
  projectDir: string,
  config: ProjectConfig,
  templatesDir: string
): Promise<void> {
  await createAppStructure(projectDir, config)
  await createCIStructure(projectDir, config)

  const templatePath = path.join(templatesDir, config.framework, 'standalone')
  await copyTemplateFiles(templatePath, projectDir)
}

async function createAppStructure(appDir: string, config: ProjectConfig): Promise<void> {
  try {
    const folders = [
      'src/controllers',
      'src/services',
      'src/routes',
      'src/utils',
      'src/types',
      'tests/unit',
      'tests/integration',
    ]

    switch (config.framework) {
      case 'express':
        folders.push('src/middleware')
        break
      case 'fastify':
        folders.push('src/plugins')
        break
      default:
        throw new Error('framework not found: ' + config.framework)
    }

    if (config.askDb) {
      switch (config.dbType) {
        case 'postgres':
          folders.push('src/db')
          folders.push('prisma')
          break
        case 'mongo':
          folders.push('src/db')
          folders.push('src/models')
          break
        case 'mysql':
          folders.push('src/db')
          folders.push('prisma')
          break
        default:
          throw new Error('Database not found: ' + config.dbType)
      }
    }

    for (const folder of folders) {
      try {
        await fs.ensureDir(path.join(appDir, folder))
      } catch (error) {
        if (error instanceof Error) {
          throw new FileOperationError('create directory', appDir, error)
        }
        throw error
      }
    }
    const emptyFolders = ['src/controllers', 'src/services', 'tests/unit', 'tests/integration']
    for (const folder of emptyFolders) {
      try {
        await fs.writeFile(path.join(appDir, folder, '.gitkeep'), '')
      } catch (error) {
        if (error instanceof Error) {
          throw new FileOperationError('create .gitkeep file', appDir, error)
        }
        throw error
      }
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create app structure', appDir, error)
    }
    throw error
  }
}

async function createPackagesStructure(projectDir: string, config: ProjectConfig): Promise<void> {
  const packagesDir = path.join(projectDir, 'packages')

  await createEslintConfigPackage(packagesDir, config)
  await createTypeScriptConfigPackage(packagesDir, config)
  await createSharedPackage(packagesDir, config)
}
