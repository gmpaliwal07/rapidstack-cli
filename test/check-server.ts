/**
 * Checks a running project that was created with login and security.
 * Usage: bun test/check-server.ts http://localhost:3000
 */
const url = process.argv[2]
if (!url) throw new Error('Give the address of the server')

let failures = 0
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failures++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`)
}
async function send(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const response = await fetch(url + path, { method, headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
  const text = await response.text()
  let json: any
  try {
    json = JSON.parse(text)
  } catch {}
  return { status: response.status, json, text, headers: response.headers }
}
const bearer = (token: string) => ({ authorization: `Bearer ${token}` })

for (let i = 0; ; i++) {
  if (await fetch(url + '/health').then(r => r.ok, () => false)) break
  if (i === 60) throw new Error('The server did not start')
  await new Promise(r => setTimeout(r, 500))
}

const email = `user-${Date.now()}@example.com`
const password = 'correct horse battery'

const registered = await send('POST', '/auth/register', { email: ` ${email.toUpperCase()} `, password, name: 'Test' })
check('register', [registered.status, registered.json?.user?.email, registered.json?.user?.name], [201, email, 'Test'])
check('the password hash is never sent', /hash|\$2[aby]\$/i.test(registered.text), false)
check('the same email cannot register twice', (await send('POST', '/auth/register', { email, password })).status, 409)
const race = await Promise.all([1, 2, 3].map(() => send('POST', '/auth/register', { email: 'race-' + email, password })))
check('the same email cannot register twice at once', race.map(r => r.status).sort(), [201, 409, 409])

const good = await send('POST', '/auth/login', { email, password })
check('login with the right password', good.status, 200)
const wrong = await send('POST', '/auth/login', { email, password: 'wrong password' })
check('login with a wrong password is refused', [wrong.status, wrong.json?.accessToken ?? null], [401, null])
const unknown = await send('POST', '/auth/login', { email: 'nobody@example.com', password })
check('an unknown email gets the same answer', [unknown.status, unknown.text], [wrong.status, wrong.text])
check('login without a password is refused', (await send('POST', '/auth/login', { email })).status, 400)
check('a query object instead of text is refused', (await send('POST', '/auth/login', { email: { $ne: null }, password: { $ne: null } })).status, 400)
check('a too long password is refused', (await send('POST', '/auth/register', { email: 'long-' + email, password: 'é'.repeat(40) })).status, 400)

const { accessToken, refreshToken } = good.json
const me = await send('GET', '/auth/me', undefined, bearer(accessToken))
check('a signed-in user can read their profile', [me.status, me.json?.user?.email], [200, email])
check('no token is refused', (await send('GET', '/auth/me')).status, 401)
check('a changed token is refused', (await send('GET', '/auth/me', undefined, bearer(accessToken.slice(0, -4) + 'AAAA'))).status, 401)
check('a refresh token is not an access token', (await send('GET', '/auth/me', undefined, bearer(refreshToken))).status, 401)
check('an access token is not a refresh token', (await send('POST', '/auth/refresh', { refreshToken: accessToken })).status, 401)
const unsigned = [{ alg: 'none', typ: 'JWT' }, { type: 'access', sub: good.json.user.id, exp: 9999999999 }].map(p => Buffer.from(JSON.stringify(p)).toString('base64url')).join('.') + '.'
check('an unsigned token is refused', (await send('GET', '/auth/me', undefined, bearer(unsigned))).status, 401)
const refreshed = await send('POST', '/auth/refresh', { refreshToken })
check('a refresh token gives new tokens', [refreshed.status, (await send('GET', '/auth/me', undefined, bearer(refreshed.json?.accessToken))).status], [200, 200])

const cors = async (origin: string) => (await send('GET', '/health', undefined, { origin })).headers.get('access-control-allow-origin')
check('an unknown website is not allowed', await cors('https://evil.example'), null)
check('the configured website is allowed', await cors('http://localhost:5173'), 'http://localhost:5173')
check('security headers are set', (await send('GET', '/health')).headers.get('x-content-type-options'), 'nosniff')
const broken = await send('POST', '/auth/login', '{broken')
check('broken JSON gives a clean error', [broken.status, /:\d+:\d+|node_modules/.test(broken.text)], [400, false])
check('an unknown page', (await send('GET', '/nope')).json, { error: 'Not found' })
const guesses = await Promise.all(Array.from({ length: 25 }, () => send('POST', '/auth/login', { email: 'nobody@example.com', password: 'x' }, { 'x-forwarded-for': String(Math.random()) })))
check('password guessing is slowed down', guesses.some(r => r.status === 429), true)

console.log(failures ? `${failures} failed` : 'All passed')
process.exit(failures ? 1 : 0)
