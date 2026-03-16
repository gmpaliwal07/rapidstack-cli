import fs from 'fs-extra'
import path from 'path'
export async function ensureDir(dirPath: string): Promise<void> {
  await fs.ensureDir(dirPath)
}
export async function fileExists(filePath: string): Promise<boolean> {
  return await fs.pathExists(filePath)
}

export async function copyFile(src: string, dest: string): Promise<void> {
  try {
    if (!(await fs.pathExists(src))) {
      throw new Error(`Source file not found: ${src}`)
    }

    await fs.ensureDir(path.dirname(dest))

    await fs.copy(src, dest)
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to copy ${src} to ${dest}: ${error.message}`)
    }
    throw error
  }
}
export async function removeFile(filePath: string): Promise<void> {
  try {
    if (!(await fs.pathExists(filePath))) {
      throw new Error(`File not found: ${filePath}`)
    }
    await fs.remove(filePath)
  } catch {}
}

export async function readJSON<T = any>(filePath: string): Promise<T> {
  try {
    if (!(await fs.pathExists(filePath))) {
      throw new Error(`File not found: ${filePath}`)
    }

    const content = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in ${filePath}: ${error.message}`)
    }
    throw error
  }
}

export async function writeJSON(filePath: string, data: any): Promise<void> {
  try {
    if (!(await fs.pathExists(filePath))) {
      throw new Error(`File not found: ${filePath}`)
    }
    await fs.writeFile(filePath, JSON.stringify(data, null, 2))
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to write to ${filePath}: ${error.message}`)
    }
    throw error
  }
}
