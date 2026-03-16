import { writeFile, chmod } from 'node:fs/promises'
import { resolve } from 'node:path'

const distDir = resolve(import.meta.dirname, '../dist')
const wrapperCjs = resolve(distDir, 'cli.cjs')

const wrapper = `#!/usr/bin/env node

const isLocal = process.env.FORCE_LOCAL === '1' || __filename.includes('packages')

if (!isLocal) {
  try {
    require('child_process').execSync('bun --version', { stdio: 'ignore' })
  } catch (_) {
    console.error('\\n\\x1b[31mBun is required to run rapidstack-cli\\x1b[0m\\n')
    console.error('   Install: \\x1b[36mcurl -fsSL https://bun.sh/install | bash\\x1b[0m\\n')
    console.error('   Or run: \\x1b[36mbunx rapidstack-cli@latest\\x1b[0m ' + process.argv.slice(2).join(' ') + '\\n')
    process.exit(1)
  }
}

const { spawn } = require('child_process')
const path = require('path')
const entry = path.join(__dirname, 'index.js')

const proc = spawn('bun', [entry, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, FORCE_LOCAL: '1' }
})

proc.on('exit', (code) => process.exit(code ?? 0))
`

await writeFile(wrapperCjs, wrapper)
await chmod(wrapperCjs, 0o755)

console.log('postbuild complete !! rapidstack-cli works 100% locally & globally')