import path from 'path'
import type { ProjectConfig } from '../prompts'
import { FileOperationError } from '../core/errors'
import { renderRapidToFile, type RapidContext } from '../core/rapid-template'

export async function generateIndex(
  projectDir: string,
  config: ProjectConfig,
  tmpltDir: string
): Promise<void> {
  const targetAppDir = config.type === 'monorepo' ? path.join(projectDir, 'apps/api') : projectDir

  try {
    const context: RapidContext = {
      projectName: config.name,
      hasConfig: config.features.includes('config'),
      hasLogger: config.features.includes('logger'),
      framework: config.framework,
      language: config.language,
      packageManager: config.packageManager,
      hasDatabase: false,
      hasSecurity: false,
      hasValidation: false,
      hasAuth: false,
    }

    const tmpltPath = path.join(tmpltDir, config.framework, 'index.ts.rapid')
    const ext = config.language === 'typescript' ? 'ts' : 'js'

    await renderRapidToFile(tmpltPath, context, path.join(targetAppDir, `src/index.${ext}`))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('generate index.ts', targetAppDir, error)
    }
    throw error
  }
}
