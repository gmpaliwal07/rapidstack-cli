# RapidStack CLI

**Create a ready-to-run Node.js API in seconds, with login, database and security already set up.**

[![CI](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/rapidstack-cli)](https://www.npmjs.com/package/rapidstack-cli)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

```sh
npx rapidstack-cli my-api
```

Or `bunx rapidstack-cli my-api`. It asks a few questions, creates the project and shows what to do next. You need Node.js 20.19 or newer to create a project, and 22.12 or newer to run it.

> [!WARNING]
> **Projects created with version 1.2.6 or older and "JWT Auth" do not check passwords.** See [Fix an older project](#fix-an-older-project).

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
| **Login** | Register, sign in, refresh and profile, with bcrypt and JWT |

## Without questions

```sh
npx rapidstack-cli my-api --db postgres --features logger,security,auth --yes
```

Run `npx rapidstack-cli --help` for all options.

## Security of new projects

- Passwords are stored as bcrypt hashes and always checked. An unknown email and a wrong password get the same answer.
- Every project gets its own random secret in `.env`, which git ignores.
- Access tokens last 15 minutes. A refresh token cannot be used as an access token.
- No website can call the API from a browser until you add it to `ALLOWED_ORIGINS`.
- Errors do not reveal internal details.

Refresh tokens stay valid until they expire, even after a password change. Keep a list of tokens in your database if you need to cancel them.

Each release is tested by creating projects with all four package managers and signing in to them on real databases.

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
