# RapidStack CLI

Production-ready Node.js boilerplate generator — Express/Fastify in seconds.

[![CI](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml)
[![npm version](https://badge.fury.io/js/rapidstack-cli.svg)](https://www.npmjs.com/package/rapidstack-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## Quick Start

```bash
npx rapidstack-cli@latest
# or
bunx rapidstack-cli@latest
# or
pnpm dlx rapidstack-cli@latest
```

## What it generates

- **Frameworks**: Express or Fastify
- **Languages**: TypeScript or JavaScript
- **Architecture**: Standalone or Monorepo (Turborepo)
- **Databases**: PostgreSQL, MongoDB, MySQL (Prisma / Mongoose)
- **Auth**: JWT with refresh tokens
- **Extras**: Helmet, CORS, Rate limiting, Zod validation, Pino logging

## Options

```bash
rapidstack-cli --help
rapidstack-cli --version
```

## Contributing

```bash
git clone https://github.com/gmpaliwal07/rapidstack-cli.git
cd rapidstack-cli
bun install
bun run dev
```

Issues and PRs welcome.

## License

MIT © [Gaurav Paliwal](https://github.com/gmpaliwal07)
