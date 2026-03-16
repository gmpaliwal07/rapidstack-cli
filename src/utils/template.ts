import path from 'path'
import type { ProjectConfig } from '../prompts'
import fs from 'fs-extra'
import { getPkgMangerVersion } from './package-manager'
import { TemplateError } from '../core/errors'

export async function replacePlaceholders(projectDir: string, config: ProjectConfig) {
  const targetDir = config.type === 'monorepo' ? path.join(projectDir, 'apps/api') : projectDir

  try {
    await replaceInFile(path.join(targetDir, 'package.json'), '{{name}}', config.name)

    if (config.type === 'monorepo') {
      await replaceInFile(path.join(projectDir, 'package.json'), '{{name}}', config.name)
      await updatePackageManager(projectDir, config.packageManager)
    } else {
      await updatePackageManager(targetDir, undefined)
    }
  } catch (error) {
    throw new TemplateError('replace placeholders', projectDir)
  }
}

async function replaceInFile(filePath: string, search: string, replace: string): Promise<void> {
  try {
    if (!(await fs.pathExists(filePath))) return
    let content = await fs.readFile(filePath, 'utf-8')
    content = content.replace(new RegExp(search, 'g'), replace)
    await fs.writeFile(filePath, content)
  } catch {
    throw new TemplateError('replace in file', filePath)
  }
}

async function updatePackageManager(projectDir: string, pm?: string): Promise<void> {
  const pkgPath = path.join(projectDir, 'package.json')

  try {
    if (!(await fs.pathExists(pkgPath))) return

    const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf-8'))

    if (pm) {
      const pmVersion = await getPkgMangerVersion(pm)
      pkg.packageManager = pmVersion
    } else {
      delete pkg.packageManager
    }

    await fs.writeFile(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
  } catch {
    throw new TemplateError(pm ? 'add package manager' : 'remove package manager', projectDir)
  }
}
