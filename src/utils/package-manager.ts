import path from 'path'
import fs from 'fs-extra'
import { execSync } from 'child_process'
import { PACKAGE_MANAGER_VERSIONS, FEATURE_DEPS } from '../constants'
import type { ProjectConfig } from '../prompts'
import { FileOperationError } from '../core/errors'

export async function getPkgMangerVersion(pm: string): Promise<string> {
  try {
    const versionCmd = {
      bun: 'bun --version',
      pnpm: 'pnpm --version',
      npm: 'npm --version',
      yarn: 'yarn --version',
    }[pm]

    if (!versionCmd) throw new Error(`Unknown package manager: ${pm}`)
    const result = execSync(versionCmd, { encoding: 'utf8' }).trim()
    return `${pm}@${result}`
  } catch (error) {
    const fallback = PACKAGE_MANAGER_VERSIONS[pm as keyof typeof PACKAGE_MANAGER_VERSIONS]
    if (fallback) {
      console.warn(`Could not detect ${pm} version, using default: ${fallback}`)
      return fallback
    }
    throw new Error(`Failed to detect ${pm} version and no default available`)
  }
}

export async function updateDeps(projectDir: string, config: ProjectConfig): Promise<void> {
  const targetAppDir = config.type === 'monorepo' ? path.join(projectDir, 'apps/api') : projectDir
  const pkgPath = path.join(targetAppDir, 'package.json')

  try {
    if (!(await fs.pathExists(pkgPath))) {
      throw new Error(`package.json not found at ${pkgPath}`)
    }

    const content = await fs.readFile(pkgPath, 'utf-8')
    const pkg = JSON.parse(content)

    pkg.dependencies = pkg.dependencies || {}
    pkg.devDependencies = pkg.devDependencies || {}

    const allFrameworks = ['express', 'fastify'] as const
    for (const fw of allFrameworks) {
      if (fw !== config.framework) {
        const fwDeps = FEATURE_DEPS.framework[fw]
        if (fwDeps) {
          for (const pkgName of Object.keys(fwDeps)) {
            delete pkg.dependencies[pkgName]
            delete pkg.devDependencies[pkgName]
          }
        }
      }
    }

    const frameworkDeps =
      FEATURE_DEPS.framework[config.framework as keyof typeof FEATURE_DEPS.framework]
    if (frameworkDeps) {
      for (const [pkgName, version] of Object.entries(frameworkDeps)) {
        if (pkgName.startsWith('@types/')) {
          pkg.devDependencies[pkgName] = version
        } else {
          pkg.dependencies[pkgName] = version
        }
      }
    }

    for (const feature of config.features) {
      const featureDeps = FEATURE_DEPS[feature as keyof typeof FEATURE_DEPS]
      if (featureDeps) {
        const depsForFramework = (featureDeps[config.framework as keyof typeof featureDeps] ??
          {}) as Record<string, string>
        const commonDeps = (featureDeps['common' as keyof typeof featureDeps] ?? {}) as Record<string, string>
        const finalDeps: Record<string, string> = { ...commonDeps, ...depsForFramework }
        for (const [pkgName, version] of Object.entries(finalDeps)) {
          if (pkgName.startsWith('@types/')) {
            pkg.devDependencies[pkgName] = version
          } else {
            pkg.dependencies[pkgName] = version
          }
        }
      }
    }

    if (config.askDb && config.dbType) {
      const dbDeps = FEATURE_DEPS.database[config.dbType as keyof typeof FEATURE_DEPS.database]
      if (dbDeps) {
        for (const [pkgName, version] of Object.entries(dbDeps)) {
          if (pkgName.startsWith('@types/')) {
            pkg.devDependencies[pkgName] = version
          } else {
            pkg.dependencies[pkgName] = version
          }
        }
      }
    }

    await fs.writeFile(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new FileOperationError('parse package.json', pkgPath, error)
    }
    if (error instanceof Error) {
      throw new FileOperationError('update dependencies', pkgPath, error)
    }
    throw error
  }
}