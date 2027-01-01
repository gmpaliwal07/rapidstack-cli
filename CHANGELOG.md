# Changelog

## 1.3.1

- Updated the library that asks the questions (`@clack/prompts` 1.9.0).
- The README explains the created files, the login requests and how to protect a route.

## 1.3.0

### Security

- **Login now checks the password.** In projects created with 1.2.6 or older, it did not. See "Fix an older project" in the README.
- New projects contain a `.gitignore`. It was missing from the published package, so `.env` could be committed by accident.
- Websites must be on an allow list. Before, Express projects without a list let any website make requests with a user's login.
- Refresh tokens no longer work as access tokens.
- Every project gets its own random secret.
- Rate limits can no longer be avoided by sending a fake address.

### Fixed

- Protected pages work with PostgreSQL and MySQL, and login works with Express and MongoDB.
- The app connects to the database even when login was not chosen.
- Monorepos can be installed with npm and Yarn.
- JavaScript projects start with Node.js when all features are chosen.

### Changed

- Creating a project no longer needs Bun.
- The package has one direct dependency instead of nine.
- All choices are available as options, for use without questions.
- New projects use Express 5 and Fastify 5, and need Node.js 22.12 or newer.
- Settings moved from `config/` to `src/config`. Sign-in tokens use one secret instead of a key pair.
- The shared ESLint package was removed from monorepos, because it did not work.
