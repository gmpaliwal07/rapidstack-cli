import path from 'path'
import fs from 'fs-extra'
import type { ProjectConfig } from '../prompts'
import { FileOperationError } from '../core/errors'

export async function transformToJavaScript(
  projectDir: string,
  config: ProjectConfig
): Promise<void> {
  if (config.language !== 'javascript') return

  const targetAppDir = config.type === 'monorepo' ? path.join(projectDir, 'apps/api') : projectDir

  try {
    await fs.remove(path.join(targetAppDir, 'tsconfig.json')).catch(() => {})
    await fs.remove(path.join(targetAppDir, 'src/types')).catch(() => {})
    await cleanupPackageJson(path.join(targetAppDir, 'package.json'))
    await fixEntryScripts(path.join(targetAppDir, 'package.json'))
  } catch (error) {
    throw new FileOperationError(
      'transform to JavaScript',
      targetAppDir,
      error instanceof Error ? error : new Error(String(error))
    )
  }
}

async function cleanupPackageJson(pkgPath: string): Promise<void> {
  if (!(await fs.pathExists(pkgPath))) return

  const pkg = await fs.readJSON(pkgPath)
  const tsDeps = [
    'typescript',
    '@types/node',
    '@types/express',
    '@types/jsonwebtoken',
    '@types/bcryptjs',
    '@types/cors',
    'ts-node',
    'tsx',
    'tscpaths',
    '@swc/core',
    'tsconfig-paths',
  ]

  tsDeps.forEach(dep => {
    delete pkg.devDependencies?.[dep]
    delete pkg.dependencies?.[dep]
  })

  if (pkg.devDependencies && Object.keys(pkg.devDependencies).length === 0) {
    delete pkg.devDependencies
  }
  delete pkg.scripts?.build
  delete pkg.scripts?.['type-check']
  delete pkg.scripts?.['lint:types']

  pkg.type = 'module'

  await fs.writeFile(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
}

async function fixEntryScripts(pkgPath: string): Promise<void> {
  if (!(await fs.pathExists(pkgPath))) return

  const pkg = await fs.readJSON(pkgPath)

  if (!pkg.scripts) return

  const jsScripts = ['dev', 'start', 'preview', 'serve']

  for (const script of jsScripts) {
    if (typeof pkg.scripts[script] === 'string') {
      pkg.scripts[script] = pkg.scripts[script]
        .replace(/ts-node/g, 'node')
        .replace(/tsx/g, 'node')
        .replace(/\.ts/g, '.js')
        .replace(/src\/index\.ts/g, 'src/index.js')
        .replace(/dist\/index\.js/g, 'src/index.js')
    }
  }

  await fs.writeFile(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
}
