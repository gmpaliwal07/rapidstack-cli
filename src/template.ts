export type Flags = Record<string, boolean>

/**
 * Keeps or drops the lines between "//? condition" and "//?". A condition is one or
 * more flags joined with "|" (or), each optionally negated with "!".
 */
export function renderConditions(source: string, flags: Flags, file = 'template'): string {
  const out: string[] = []
  const open: boolean[] = []
  for (const line of source.split('\n')) {
    const marker = /^\s*(?:\/\/|#)\?\s*(.*?)\s*$/.exec(line)
    if (!marker) {
      if (open.every(Boolean)) out.push(line)
    } else if (marker[1] === '') {
      if (open.pop() === undefined) throw new Error(`${file}: closing marker without an opening one`)
    } else {
      open.push(
        marker[1].split('|').some(part => {
          const negated = part.trim().startsWith('!')
          const name = part.trim().replace(/^!/, '')
          if (!(name in flags)) throw new Error(`${file}: unknown condition "${name}"`)
          return negated ? !flags[name] : flags[name]
        })
      )
    }
  }
  if (open.length) throw new Error(`${file}: a condition is not closed`)
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}
