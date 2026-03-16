import fs from 'fs-extra'
import { FileOperationError, TemplateError } from './errors'
import path from 'path'
import * as prettier from 'prettier'

export interface RapidContext {
  projectName: string
  hasConfig: boolean
  hasLogger: boolean
  hasSecurity: boolean
  hasValidation: boolean
  hasAuth: boolean
  hasDatabase: boolean
  framework: 'express' | 'fastify'
  language: 'typescript' | 'javascript' | 'json' | 'yaml'
  dbType?: 'mongo' | 'postgres' | 'mysql' | undefined
  packageManager: 'npm' | 'yarn' | 'pnpm' | 'bun'
  [key: string]: any
}

interface TmpltMetadata {
  lang?: string
  framework?: string
  description?: string
}

export class RapidTemplate {
  private content: string
  private metadata: TmpltMetadata = {}
  private filePath: string

  constructor(filePath: string) {
    this.filePath = filePath
    this.content = ''
  }

  async load(): Promise<void> {
    try {
      if (!(await fs.pathExists(this.filePath))) {
        throw new Error(`${this.filePath} not found`)
      }
      this.content = await fs.readFile(this.filePath, 'utf8')
      this.parseMetadataAndStripDirectives()
    } catch (error) {
      if (error instanceof Error) {
        throw new FileOperationError('load', this.filePath, error)
      }
      throw error
    }
  }

  private parseMetadataAndStripDirectives(): void {
    const metadataPattern = /^@(lang|language|framework|description)\s+(.+)$/gm
    const metadata: TmpltMetadata = {}
    let match

    let lastIndex = 0
    let outParts: string[] = []
    while ((match = metadataPattern.exec(this.content)) !== null) {
      const start = match.index
      const end = metadataPattern.lastIndex
      outParts.push(this.content.slice(lastIndex, start))
      lastIndex = end

      const keyRaw = match[1].trim()
      const value = match[2]?.trim()
      const key = keyRaw === 'language' ? 'lang' : (keyRaw as keyof TmpltMetadata)
      if (value) {
        if (key === 'lang') metadata.lang = value
        else if (key === 'framework') metadata.framework = value
        else if (key === 'description') metadata.description = value
      }
    }
    outParts.push(this.content.slice(lastIndex))
    this.content = outParts.join('').replace(/^\s*\n/, '')
    this.metadata = metadata
  }

  getMetadata(): TmpltMetadata {
    return this.metadata
  }

  private fixImportExtensions(code: string): string {
    return code.replace(
      /^((?:import|export).*from\s+['"])([^'"]+)(['"])/gm,
      (match, prefix, importPath, suffix) => {
        if (
          /\.[a-z]+$/i.test(importPath) ||
          !importPath.startsWith('.') ||
          path.isAbsolute(importPath)
        ) {
          return match
        }

        if (importPath.endsWith('/index')) {
          return `${prefix}${importPath}.js${suffix}`
        }
        if (importPath.endsWith('/')) {
          return `${prefix}${importPath}index.js${suffix}`
        }

        const resolved = this.resolveImportPath(importPath)
        if (resolved.isDirectory) {
          return `${prefix}${importPath}/index.js${suffix}`
        }
        return `${prefix}${importPath}.js${suffix}`
      }
    )
  }

  private resolveImportPath(importPath: string): { isDirectory: boolean } {
    const templateDir = path.dirname(this.filePath)

    try {
      const fullPath = path.resolve(templateDir, importPath)

      if (fs.existsSync(fullPath)) {
        const stats = fs.statSync(fullPath)
        return { isDirectory: stats.isDirectory() }
      }

      const withTs = fullPath + '.ts'
      const withJs = fullPath + '.js'
      if (fs.existsSync(withTs) || fs.existsSync(withJs)) {
        return { isDirectory: false }
      }

      const lastSegment = importPath.split('/').pop() || ''
      const commonDirNames = [
        'client',
        'server',
        'utils',
        'lib',
        'src',
        'dist',
        'generated',
        'models',
        'types',
      ]
      return { isDirectory: commonDirNames.includes(lastSegment) }
    } catch {
      return { isDirectory: false }
    }
  }

  private processCondition(content: string, context: RapidContext): string {
    let output = content
    let changed = true
    let iterations = 0
    const maxIterations = 100

    while (changed && iterations < maxIterations) {
      changed = false
      iterations++

      const lines = output.split('\n')
      const result: string[] = []
      let i = 0

      while (i < lines.length) {
        const line = lines[i]
        const trimmed = line.trim()
        const ifMatch = trimmed.match(/^@if\s+(.+)$/)
        if (ifMatch) {
          const condition = ifMatch[1].trim()
          const ifIndent = line.length - line.trimStart().length
          let depth = 1
          let endIndex = -1
          const blockLines: string[] = []

          for (let j = i + 1; j < lines.length; j++) {
            const currentLine = lines[j]
            const currentTrimmed = currentLine.trim()
            if (currentTrimmed.match(/^@if\s+/)) {
              depth++
            } else if (currentTrimmed === '@endif') {
              depth--
              if (depth === 0) {
                endIndex = j
                break
              }
            }
            blockLines.push(currentLine)
          }

          if (endIndex === -1) {
            result.push(line)
            i++
            continue
          }

          const conditionValue = this.evalCondition(condition, context)
          if (conditionValue) {
            const dedented = this.dedentBlock(blockLines, ifIndent)
            result.push(...dedented)
          }
          changed = true
          i = endIndex + 1
        } else {
          result.push(line)
          i++
        }
      }

      output = result.join('\n')
    }

    if (iterations >= maxIterations) {
      console.warn('Warning: Maximum iterations reached in processCondition.')
    }

    return output
  }

  private dedentBlock(lines: string[], targetIndent: number): string[] {
    if (lines.length === 0) return lines

    let minIndent = Infinity
    for (const line of lines) {
      if (line.trim().length > 0) {
        const indent = line.length - line.trimStart().length
        minIndent = Math.min(minIndent, indent)
      }
    }

    if (minIndent === Infinity) return lines

    const dedentAmount = Math.max(0, minIndent - targetIndent)

    return lines.map(line => {
      if (line.trim().length === 0) {
        return ''
      }
      if (dedentAmount > 0 && line.startsWith(' '.repeat(dedentAmount))) {
        return line.slice(dedentAmount)
      }
      return line
    })
  }

  private processStripTypes(content: string, context: RapidContext): string {
    if (context.language !== 'javascript') {
      return content.replace(/^@stripTypes\s*$/gm, '').replace(/^@endStripTypes\s*$/gm, '')
    }

    const lines = content.split('\n')
    const result: string[] = []
    let inBlock = false
    let blockContent: string[] = []

    for (let line of lines) {
      const trimmed = line.trim()
      if (trimmed === '@stripTypes') {
        inBlock = true
        blockContent = []
        continue
      }
      if (trimmed === '@endStripTypes') {
        inBlock = false
        let blockCode = blockContent.join('\n')
        blockCode = this.processCondition(blockCode, context)
        blockCode = this.processVar(blockCode, context)
        const transpiled = this.transpileTypeScript(blockCode)
        const withFixedImports = this.fixImportExtensions(transpiled)
        result.push(withFixedImports)
        continue
      }

      if (inBlock) {
        blockContent.push(line)
      } else {
        result.push(line)
      }
    }

    return result.join('\n')
  }

  private transpileTypeScript(code: string): string {
    try {
      // Try dynamic import for Babel (will work in published package)
      return this.transpileWithBabel(code)
    } catch (error) {
      console.warn('Babel transpilation failed, using regex fallback:', error)
      return this.fallbackStripTypes(code)
    }
  }

  private transpileWithBabel(code: string): string {
    try {
      const babel = require('@babel/core')

      const result = babel.transformSync(code, {
        presets: [
          [
            '@babel/preset-typescript',
            {
              isTSX: false,
              allExtensions: false,
              allowDeclareFields: true,
              onlyRemoveTypeImports: true,
            },
          ],
        ],
        plugins: [],
        retainLines: true,
        compact: false,
        comments: true,
        filename: 'virtual.ts',
      })

      if (!result || !result.code) {
        throw new Error('Babel returned no code')
      }
      return result.code
    } catch (error) {
      throw error
    }
  }

  private fallbackStripTypes(code: string): string {
    let result = code

    // Remove type-only imports
    result = result.replace(/^import\s+type\s+.+$/gm, '')

    // Remove interfaces
    result = result.replace(/^interface\s+\w+\s*\{[\s\S]*?\n\}/gm, '')

    // Remove type aliases
    result = result.replace(/^type\s+\w+\s*=\s*[\s\S]*?;$/gm, '')

    // Remove enums
    result = result.replace(/^enum\s+\w+\s*\{[\s\S]*?\n\}/gm, '')

    // Remove type annotations from variables, parameters, etc.
    result = result.replace(/:\s*[A-Za-z0-9_\[\]\.<>{},\s|?&-]+(?=\s*[=,);])/g, '')

    // Remove type parameters from generics
    result = result.replace(/<[A-Za-z0-9_\[\]\.<>{},\s|?&-]+>/g, '')

    // Remove 'as' type assertions
    result = result.replace(/\s+as\s+[A-Za-z0-9_\[\]\.<>{},\s|?&-]+/g, '')

    // Remove type predicates
    result = result.replace(/:\s*\w+\s+is\s+[A-Za-z0-9_\[\]\.<>{},\s|?&-]+/g, '')

    // Clean up empty lines
    result = result.replace(/\n\n\n+/g, '\n\n')

    result = this.fixImportExtensions(result)

    return result
  }

  private evalCondition(condition: string, context: RapidContext): boolean {
    const trimmed = condition.trim()

    if (trimmed.includes('||')) {
      return trimmed
        .split('||')
        .map(s => s.trim())
        .some(part => this.evalCondition(part, context))
    }

    if (trimmed.includes('&&')) {
      return trimmed
        .split('&&')
        .map(s => s.trim())
        .every(part => this.evalCondition(part, context))
    }
    return this.evalSingleCondition(trimmed, context)
  }

  private evalSingleCondition(condition: string, context: RapidContext): boolean {
    if (!condition) return false

    if (condition.startsWith('!')) {
      const key = condition.slice(1).trim()
      return !Boolean(context[key])
    }

    let m = condition.match(/^(\w+)\s*(==|===)\s*"([^"]+)"$/)
    if (m) {
      const [, key, , value] = m
      return context[key] === value
    }

    m = condition.match(/^(\w+)\s*(==|===)\s*(\w+)$/)
    if (m) {
      const [, key, , value] = m
      return String(context[key]) === value
    }

    m = condition.match(/^(\w+)\s*(!=|!==)\s*"([^"]+)"$/)
    if (m) {
      const [, key, , value] = m
      return context[key] !== value
    }

    m = condition.match(/^(\w+)\s*(!=|!==)\s*(\w+)$/)
    if (m) {
      const [, key, , value] = m
      return String(context[key]) !== value
    }

    if (condition in context) {
      return Boolean(context[condition])
    }

    return false
  }

  private processVar(content: string, context: RapidContext): string {
    let output = content
    let previous = ''
    let iterations = 0
    const maxIterations = 50

    while (output !== previous && iterations < maxIterations) {
      previous = output
      output = output.replace(/@\{([^}]+)\}/g, (_match, variable) => {
        return this.resolveVars(variable.trim(), context)
      })
      iterations++
    }
    return output
  }

  private resolveVars(variable: string, context: RapidContext): string {
    const parts = variable.split('.')
    let val: any = context
    for (const part of parts) {
      if (val && typeof val === 'object' && part in val) {
        val = val[part]
      } else {
        return ''
      }
    }
    return String(val ?? '')
  }

  private processIncludes(content: string, context: RapidContext): string {
    const includePattern = /@include\s+(.+)$/gm
    return content.replace(includePattern, (_match, filename) => {
      try {
        const includePath = path.join(path.dirname(this.filePath), filename.trim())
        const includeTmplt = new RapidTemplate(includePath)
        includeTmplt.content = fs.readFileSync(includePath, 'utf-8')
        includeTmplt.parseMetadataAndStripDirectives()
        return includeTmplt.renderSync(context)
      } catch (error) {
        throw new TemplateError(this.filePath, `Failed to include ${filename}`)
      }
    })
  }

  private renderSync(context: RapidContext): string {
    let out = this.content
    out = out.replace(/^@(lang|language|framework|description)\s+.+$/gm, '')
    out = this.processStripTypes(out, context)
    out = this.processCondition(out, context)
    out = this.processVar(out, context)
    out = this.processIncludes(out, context)
    out = this.cleanupSpaces(out)
    return out
  }

  private cleanupSpaces(content: string): string {
    const lines = content.split('\n').map(l => l.replace(/\s+$/g, ''))
    const out: string[] = []
    let lastWasBlank = false
    for (const l of lines) {
      const isBlank = l.trim().length === 0
      if (isBlank) {
        if (!lastWasBlank) {
          out.push('')
          lastWasBlank = true
        }
      } else {
        out.push(l)
        lastWasBlank = false
      }
    }
    return out.join('\n').trim() + '\n'
  }

  private async formatWithPrettier(
    content: string,
    context: RapidContext,
    filePath?: string
  ): Promise<string> {
    try {
      if (!this.shouldFormatFile(filePath)) return content

      const actualPath = filePath ? filePath.replace(/\.rapid$/, '') : ''
      const ext = actualPath ? path.extname(actualPath).toLowerCase() : ''

      const extToParser: Record<string, prettier.BuiltInParserName> = {
        '.ts': 'typescript',
        '.js': 'babel',
        '.mjs': 'babel',
        '.cjs': 'babel',
        '.json': 'json',
        '.yaml': 'yaml',
        '.yml': 'yaml',
      }

      let parser: prettier.BuiltInParserName | undefined = extToParser[ext]

      if (!parser) {
        switch (context.language) {
          case 'typescript':
            parser = 'typescript'
            break
          case 'javascript':
            parser = 'babel'
            break
          case 'json':
            parser = 'json'
            break
          case 'yaml':
            parser = 'yaml'
            break
          default:
            return content
        }
      }

      return await prettier.format(content, {
        parser,
        semi: true,
        singleQuote: false,
        tabWidth: 2,
        trailingComma: 'es5',
        printWidth: 100,
        arrowParens: 'always',
      })
    } catch (error) {
      console.warn('Prettier formatting failed, using raw output:', error)
      return content
    }
  }

  private shouldFormatFile(filePath?: string): boolean {
    if (!filePath) return true
    const actualPath = filePath.replace(/\.rapid$/, '')
    const ext = path.extname(actualPath).toLowerCase()
    const basename = path.basename(actualPath)

    const skipExtensions = ['.prisma', '.env', '.log']
    if (skipExtensions.includes(ext)) return false

    const skipFiles = [
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
      'bun.lockb',
      '.eslintrc',
      '.prettierrc',
      'tsconfig.json',
    ]
    if (skipFiles.includes(basename)) return false

    if (basename.startsWith('.') && !ext) return false

    return true
  }

  async render(context: RapidContext, destPath?: string): Promise<string> {
    let out = this.renderSync(context)
    const filePathForFormatting = destPath || this.filePath
    out = await this.formatWithPrettier(out, context, filePathForFormatting)
    return out
  }

  validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = []

    const ifCount = (this.content.match(/@if\s+/g) || []).length
    const endifCount = (this.content.match(/@endif/g) || []).length
    if (ifCount !== endifCount) {
      errors.push(`Unmatched @if/@endif blocks: ${ifCount} @if vs ${endifCount} @endif`)
    }

    const openBraces = (this.content.match(/@\{/g) || []).length
    const closeBraces = (this.content.match(/\}/g) || []).length
    if (openBraces > closeBraces) {
      errors.push(`Unclosed variable interpolation: ${openBraces} @{ vs ${closeBraces} }`)
    }

    return {
      valid: errors.length === 0,
      errors,
    }
  }
}

export async function renderTmplt(tmpltPath: string, context: RapidContext, destPath?: string) {
  const tmplt = new RapidTemplate(tmpltPath)
  await tmplt.load()

  const validate = tmplt.validate()
  if (!validate.valid) {
    throw new TemplateError(tmpltPath, `Invalid template: ${validate.errors.join(', ')}`)
  }
  return await tmplt.render(context, destPath)
}

export async function renderRapidToFile(
  templatePath: string,
  context: RapidContext,
  destPath: string
) {
  try {
    const rendered = await renderTmplt(templatePath, context, destPath)
    await fs.ensureDir(path.dirname(destPath))
    await fs.writeFile(destPath, rendered)
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('renderRapidToFile', templatePath, error)
    }
    throw error
  }
}

export async function renderRapidDir(
  tmpltDir: string,
  destDir: string,
  context: RapidContext,
  options: {
    skipFiles?: string[]
    recursive?: boolean
    createLockfile?: boolean
    packageManager?: string
  } = {}
) {
  try {
    if (!(await fs.pathExists(tmpltDir))) {
      throw new Error(`Template directory not found: ${tmpltDir}`)
    }

    const entries = await fs.readdir(tmpltDir, { withFileTypes: true })

    for (const e of entries) {
      const srcPath = path.join(tmpltDir, e.name)

      if (options.skipFiles?.includes(e.name)) {
        continue
      }

      if (e.isDirectory()) {
        const destPath = path.join(destDir, e.name)
        if (options.recursive) {
          await renderRapidDir(srcPath, destPath, context, options)
        } else {
          await fs.copy(srcPath, destPath)
        }
      } else if (e.isFile()) {
        if (e.name.endsWith('.rapid')) {
          const destName = e.name.replace('.rapid', '')
          const destPath = path.join(destDir, destName)
          await renderRapidToFile(srcPath, context, destPath)
        } else {
          const destPath = path.join(destDir, e.name)
          await fs.copy(srcPath, destPath)
        }
      }
    }

    if (options.createLockfile && options.packageManager) {
      await createLockfile(destDir, options.packageManager)
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new FileOperationError('render rapid directory', tmpltDir, error)
    }
    throw error
  }
}

async function createLockfile(destDir: string, packageManager: string): Promise<void> {
  try {
    const lockfiles: Record<string, string> = {
      yarn: 'yarn.lock',
      pnpm: 'pnpm-lock.yaml',
    }

    const lockfileName = lockfiles[packageManager]
    if (!lockfileName) return

    const lockfilePath = path.join(destDir, lockfileName)
    if (!(await fs.pathExists(lockfilePath))) {
      if (packageManager === 'yarn') {
        await fs.writeFile(
          lockfilePath,
          '# This file is generated by running "yarn install" inside your project.\n# Manual changes might be lost - proceed with caution!\n\n'
        )
      } else {
        await fs.writeFile(lockfilePath, '')
      }
    }
  } catch (error) {
    console.warn(`Failed to create lockfile: ${error}`)
  }
}