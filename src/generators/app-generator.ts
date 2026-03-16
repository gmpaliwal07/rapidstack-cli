import path from 'path'
import type { ProjectConfig } from '../prompts'
import { FileOperationError } from '../core/errors'
import { renderRapidToFile, type RapidContext } from '../core/rapid-template'

export async function generateApp(
  projectDir: string,
  config: ProjectConfig,
  tmpltDir: string
): Promise<void> {
  const targetDir = config.type === 'monorepo' ? path.join(projectDir, 'apps/api') : projectDir

  try {
    const context: RapidContext = {
      projectName: config.name,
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

    const tmpltPath = path.join(tmpltDir, config.framework, 'app.ts.rapid')

    const ext = config.language === 'typescript' ? 'ts' : 'js'
    await renderRapidToFile(tmpltPath, context, path.join(targetDir, `src/app.${ext}`))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('generate app.ts', targetDir, error)
    }
    throw error
  }
}
