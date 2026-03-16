import path from 'path'
import fs from 'fs-extra'
import type { ProjectConfig } from '../prompts'
import { FileOperationError } from '../core/errors'

async function createEslintConfigPackage(
  packagesDir: string,
  config: ProjectConfig
): Promise<void> {
  const eslintDir = path.join(packagesDir, 'eslint-config')
  await fs.ensureDir(eslintDir)

  const scope = `@${config.name}`

  const packageJson = {
    name: `${scope}/eslint-config`,
    version: '0.0.0',
    private: true,
    main: 'index.js',
    devDependencies: {
      eslint: '^8.57.0',
      '@typescript-eslint/parser': '^6.21.0',
      '@typescript-eslint/eslint-plugin': '^6.21.0',
    },
  }
  try {
    await fs.writeFile(path.join(eslintDir, 'package.json'), JSON.stringify(packageJson, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create package.json', eslintDir, error)
    }
    throw error
  }

  const eslintConfig = `module.exports = {
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  root: true,
  env: {
    node: true,
    es2021: true,
  },
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  },
}
`
  try {
    await fs.writeFile(path.join(eslintDir, 'index.js'), eslintConfig)
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create index.js', eslintDir, error)
    }
    throw error
  }
}

async function createTypeScriptConfigPackage(
  packagesDir: string,
  config: ProjectConfig
): Promise<void> {
  const tsConfigDir = path.join(packagesDir, 'typescript-config')
  await fs.ensureDir(tsConfigDir)

  const scope = `@${config.name}`

  const packageJson = {
    name: `${scope}/typescript-config`,
    version: '0.0.0',
    private: true,
  }

  try {
    await fs.writeFile(path.join(tsConfigDir, 'package.json'), JSON.stringify(packageJson, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create package.json', tsConfigDir, error)
    }
    throw error
  }

  const baseTsConfig = {
    $schema: 'https://json.schemastore.org/tsconfig',
    display: 'Default',
    compilerOptions: {
      target: 'ES2020',
      module: 'ESNext',
      lib: ['ES2020'],
      moduleResolution: 'node',
      esModuleInterop: true,
      skipLibCheck: true,
      strict: true,
      forceConsistentCasingInFileNames: true,
      resolveJsonModule: true,
      isolatedModules: true,
      declaration: true,
      declarationMap: true,
      sourceMap: true,
    },
  }

  try {
    await fs.writeFile(path.join(tsConfigDir, 'base.json'), JSON.stringify(baseTsConfig, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create base.json', tsConfigDir, error)
    }
    throw error
  }

  const nodeTsConfig = {
    $schema: 'https://json.schemastore.org/tsconfig',
    display: 'Node',
    extends: './base.json',
    compilerOptions: {
      module: 'CommonJS',
      outDir: 'dist',
      rootDir: 'src',
    },
  }

  try {
    await fs.writeFile(path.join(tsConfigDir, 'node.json'), JSON.stringify(nodeTsConfig, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create node.json', tsConfigDir, error)
    }
    throw error
  }
}

async function createSharedPackage(packagesDir: string, config: ProjectConfig): Promise<void> {
  const sharedDir = path.join(packagesDir, 'shared')
  await fs.ensureDir(path.join(sharedDir, 'src'))

  const scope = `@${config.name}`

  const packageJson = {
    name: `${scope}/shared`,
    version: '0.0.0',
    private: true,
    main: './dist/index.js',
    types: './dist/index.d.ts',
    scripts: {
      build: 'tsc',
      dev: 'tsc --watch',
    },
    devDependencies: {
      typescript: '^5.3.3',
    },
  }

  try {
    await fs.writeFile(path.join(sharedDir, 'package.json'), JSON.stringify(packageJson, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create package.json', sharedDir, error)
    }
    throw error
  }

  const indexContent = `// Shared utilities and types
export * from './types'
export * from './utils'
`
  try {
    await fs.writeFile(path.join(sharedDir, 'src/index.ts'), indexContent)
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create index.ts', sharedDir, error)
    }
    throw error
  }

  const typesContent = `// Shared TypeScript types
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginationParams {
  page: number
  limit: number
}

export interface PaginatedResponse<T> extends ApiResponse<T> {
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
`
  try {
    await fs.writeFile(path.join(sharedDir, 'src/types.ts'), typesContent)
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create types.ts', sharedDir, error)
    }
    throw error
  }

  const utilsContent = `// Shared utility functions
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  return String(error)
}
`

  try {
    await fs.writeFile(path.join(sharedDir, 'src/utils.ts'), utilsContent)
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create utils.ts', sharedDir, error)
    }
    throw error
  }

  const tsConfig = {
    extends: '../../tsconfig.base.json',
    compilerOptions: {
      outDir: './dist',
      rootDir: './src',
      lib: ['ES2022', 'DOM'],
    },
  }

  try {
    await fs.writeFile(path.join(sharedDir, 'tsconfig.json'), JSON.stringify(tsConfig, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create tsconfig', sharedDir, error)
    }
    throw error
  }
}
async function createCIStructure(projectDir: string, config: ProjectConfig): Promise<void> {
  // location for monorepo root CI
  const rootCiDir = path.join(projectDir, '.github/workflows')
  const isMonorepo = config.type === 'monorepo'
  // location for standalone package CI
  const standaloneCiDir = isMonorepo
    ? path.join(projectDir, 'packages', config.name, '.github/workflows')
    : path.join(projectDir, '.github/workflows')

  // ensure both directories exist (if monorepo)
  await fs.ensureDir(rootCiDir)
  if (isMonorepo) {
    await fs.ensureDir(standaloneCiDir)
  }

  const pm = config.packageManager

  const ciWorkflow = `name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Enable corepack
        run: corepack enable

      - name: Install dependencies
        run: ${pm} install

      - name: Lint
        run: ${pm} run lint --if-present

      - name: Type check
        run: ${pm} run type-check --if-present || ${pm} run typecheck --if-present

      - name: Test
        run: ${pm} run test --if-present

      - name: Build
        run: ${pm} run build --if-present
`

  try {
    await fs.writeFile(path.join(rootCiDir, 'ci.yml'), ciWorkflow)

    if (isMonorepo) {
      await fs.writeFile(path.join(standaloneCiDir, 'ci.yml'), ciWorkflow)
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('create ci.yml', projectDir, error)
    }
    throw error
  }
}

async function copyTemplateFiles(templatePath: string, targetDir: string): Promise<void> {
  const baseFiles = ['package.json', 'tsconfig.json', '.gitignore', '.env.example']

  for (const file of baseFiles) {
    try {
      const srcFile = path.join(templatePath, file)
      if (await fs.pathExists(srcFile)) {
        await fs.copy(srcFile, path.join(targetDir, file))
      }
    } catch (error) {
      if (error instanceof Error) {
        throw new FileOperationError('copy template files', targetDir, error)
      }
      throw error
    }
  }
}

export {
  copyTemplateFiles,
  createEslintConfigPackage,
  createTypeScriptConfigPackage,
  createSharedPackage,
  createCIStructure,
}
