<div align="center">

# RapidStack CLI

**Start your Node.js API with login, database and security already working.**

[![npm](https://img.shields.io/npm/v/rapidstack-cli?color=cb3837&logo=npm)](https://www.npmjs.com/package/rapidstack-cli)
[![CI](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml)
[![Malware guard](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/guard.yml/badge.svg?branch=main)](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/guard.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![Express 5](https://img.shields.io/badge/Express%205-000000?logo=express&logoColor=white)
![Fastify 5](https://img.shields.io/badge/Fastify%205-000000?logo=fastify&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-b8a800?logo=javascript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?logo=postgresql&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479a1?logo=mysql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47a248?logo=mongodb&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2d3748?logo=prisma&logoColor=white)

<img src="assets/demo.svg" alt="One command creates an API called shop, then lists the steps to start it" width="760">

</div>

Every new API needs the same things first: a server, settings, a database connection, sign-up and login, rate limits, error handling. RapidStack writes that code for you in seconds. It is normal code in your own project, with no framework on top, so you can read and change all of it.

> [!WARNING]
> **Did you create a project with version 1.2.6 or older and choose "JWT Auth"? It does not check passwords.** See [Fix an older project](#fix-an-older-project).

## Quick start

```sh
npx rapidstack-cli my-api
```

Or with Bun: `bunx rapidstack-cli my-api`

It asks a few questions, creates the project, and lists the next steps. You need Node.js 20.19 or newer to create a project, and 22.12 or newer to run it.

## What you can choose

| | |
|---|---|
| **Framework** | Express 5 or Fastify 5 |
| **Language** | TypeScript or JavaScript |
| **Database** | PostgreSQL or MySQL with Prisma, MongoDB with Mongoose, or none |
| **Package manager** | npm, pnpm, Yarn or Bun |
| **Layout** | One app, or a monorepo with Turborepo |
| **Logging** | Pino, which hides passwords and tokens |
| **Security** | Security headers, an allow list for websites (CORS) and rate limits |
| **Validation** | Zod checks for request bodies |
| **Login** | Sign up, sign in, refresh and profile, with bcrypt and JWT |

Every project also gets a health check, clean error answers, a safe shutdown, a README and a GitHub Actions check.

## What you get

A TypeScript project with PostgreSQL and login:

```text
my-api/
├── prisma/schema.prisma     database tables
├── src/
│   ├── auth/
│   │   ├── routes.ts        /auth/register, /login, /refresh, /me
│   │   ├── service.ts       passwords and users
│   │   ├── tokens.ts        creates and checks tokens
│   │   └── guard.ts         protects your own routes
│   ├── app.ts               routes and error handling
│   ├── config.ts            reads and checks .env
│   ├── db.ts                database connection
│   ├── security.ts          headers, CORS and rate limits
│   └── index.ts             starts the server
├── .env                     your settings, with a random secret
└── .env.example             the same without secrets, for git
```

### Try the login

```sh
curl -X POST http://localhost:3000/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"me@example.com","password":"a long password"}'
```

You get the user, an `accessToken` and a `refreshToken`.

### Protect your own route

With Express:

```ts
import { requireUser } from "./auth/guard.js"

app.get("/orders", requireUser, (req, res) => {
  res.json({ orders: [], for: req.user?.email })
})
```

With Fastify:

```ts
import { requireUser } from "./auth/guard.js"

app.get("/orders", { preHandler: requireUser }, async (request) => {
  return { orders: [], for: request.user?.email }
})
```

In Express, add it above the "Not found" handler in `src/app.ts`.

## Without questions

```sh
npx rapidstack-cli my-api --db postgres --features logger,security,auth --yes
```

| Option | Values | Default with `--yes` |
|---|---|---|
| `--type` | `standalone`, `monorepo` | `standalone` |
| `--framework` | `express`, `fastify` | `express` |
| `--language` | `typescript`, `javascript` | `typescript` |
| `--pm` | `npm`, `pnpm`, `yarn`, `bun` | the one you started it with |
| `--db` | `none`, `postgres`, `mysql`, `mongo` | `none` |
| `--features` | `logger`, `security`, `validation`, `auth`, or `none` | `logger,security` |
| `--no-git` | | creates a git repository |

`auth` needs a database and adds `validation`.

## Security

**In your project**

- Passwords are stored as bcrypt hashes and always checked. An unknown email and a wrong password get the same answer.
- Every project gets its own random secret in `.env`, which git ignores.
- Access tokens last 15 minutes. A refresh token cannot be used as an access token.
- With `security`, no other website can call the API from a browser until you add it to `ALLOWED_ORIGINS`, and password guessing is slowed down.
- Errors do not reveal internal details.

Refresh tokens stay valid until they expire, even after a password change. Keep a list of tokens in your database if you need to cancel them.

**In this package**

- It has one direct dependency and no install scripts.
- Before each release, projects are created with all four package managers and signed in to on real databases.
- Releases are built on GitHub, carry a proof of origin, and need the owner's approval with 2FA on npm.

Found a problem? [Report it privately](SECURITY.md).

## Fix an older project

This applies if you chose "JWT Auth" in version 1.2.6 or older.

1. **Take the login offline, or fix it now.** In `src/routes/auth.routes`, `/login` finds the user by email and never compares the password. In PostgreSQL and MySQL projects, anyone who knows an email gets a token.
2. The easiest fix is to create a new project with the current version and copy its `src/auth` folder and `src/users` file. Passwords must be stored as bcrypt hashes in `passwordHash`.
3. Change `JWT_SECRET` or your JWT keys, so that tokens given out before the fix stop working.
4. Check that `.env` is in `.gitignore`. Older versions created no `.gitignore`. If `.env` was ever committed, replace every secret in it.

## Development

You need [Bun](https://bun.sh).

```sh
bun install
bun run test
bun run dev
```

Templates are in `templates/`, in TypeScript. The build creates the JavaScript versions. Lines between `//? feature` and `//?` are kept only if that feature was chosen.

To release, change the version in `package.json`, merge it, and push a tag such as `v1.3.1`. Approve the run on GitHub, then approve the version under **Staged Packages** on npm.

## License

MIT © [Gaurav Paliwal](https://github.com/gmpaliwal07)
