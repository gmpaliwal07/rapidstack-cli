import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { eraseTypes } from './erase-types'

/** Creates dist/templates/typescript and dist/templates/javascript. */
const root = fileURLToPath(new URL('..', import.meta.url))
const from = join(root, 'templates')
const to = join(root, 'dist/templates')
rmSync(to, { recursive: true, force: true })
cpSync(from, join(to, 'typescript'), { recursive: true })
for (const entry of readdirSync(from, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = relative(from, join(entry.parentPath, entry.name))
  const target = join(to, 'javascript', path)
  mkdirSync(dirname(target), { recursive: true })
  const source = readFileSync(join(from, path), 'utf8')
  writeFileSync(target, path.endsWith('.ts') ? eraseTypes(source, path) : source)
}
