# 🚀 RapidStack

**Production-ready Node.js boilerplate generator with Express/Fastify, TypeScript/JavaScript, and modern tooling.**

Generate full-stack Node.js projects in seconds with best practices baked in.

[![CI](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/gmpaliwal07/rapidstack-cli/actions/workflows/ci.yml)
[![npm version](https://badge.fury.io/js/rapidstack-cli.svg)](https://www.npmjs.com/package/rapidstack-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## 💭 Why RapidStack?

I was copy-pasting the same Express/Fastify setup for every new project. Auth, validation, logging, database config - **the same 300 lines every time**.

So I built a CLI to do it in couple of seconds.

If you're tired of repetitive Node.js setup, this is for you.

For the past **2 months**, I've been using this CLI tool locally to quickly spin up Node.js projects without repeating the same setup over and over. After refining the code quality, improving error handling, and adding a custom `.rapid` template system, I realized this could help other developers too.

So here it is - **RapidStack**

- Multiple frameworks (Express/Fastify)
- Both TypeScript and JavaScript
- Standalone and Monorepo setups
- Database integrations (PostgreSQL, MongoDB, MySQL)

If you're tired of copying boilerplate code or setting up the same project structure repeatedly, this tool is for you.

---

## ✨ Features

- 🎯 **Two Frameworks**: Express or Fastify
- 📦 **Project Types**: Standalone or Monorepo (Turborepo)
- 🔒 **Security**: Helmet, CORS, Rate limiting built-in
- 🗄️ **Databases**: PostgreSQL, MongoDB, MySQL support
- 🔐 **Authentication**: JWT-based auth with refresh tokens
- ✅ **Validation**: Zod schema validation
- 📝 **Logger**: Pino structured logging
- 🧪 **Testing**: Unit & integration test structure
- 📋 **Package Managers**: npm, pnpm, yarn, bun support

---

## 🎓 Learning Journey

This is my personal learning project! I built RapidStack while learning:

- CLI development with Bun
- Monorepo architecture with Turborepo
- Custom template systems
- Error handling patterns

**I'm learning too!**

If you're a senior engineer or have suggestions:

- 📧 Email me at <gmpaliwal21@gmail.com>

All feedback is welcome - constructive criticism helps me grow!

### Why Open Source?

I built this for myself and using it over 2 months and thought: _"If it helps me, maybe it'll help others."_

This is my first open source CLI tool. Expect bugs, improvements.

## 🚀 Quick Start

### Create a new project

```bash
# Using npm
npx rapidstack-cli@latest

# Using pnpm
pnpm dlx rapidstack-cli@latest

# Using bun
bunx rapidstack-cli@latest
```

## 📦 What Gets Generated

### Standalone Project

```
my-app/
├── src/
│   ├── controllers/     # Business logic
│   ├── services/        # Data layer
│   ├── routes/          # API endpoints
│   ├── middleware/      # Express middleware (or plugins/ for Fastify)
│   ├── utils/           # Helpers
│   ├── types/           # TypeScript types
│   ├── app.ts           # App setup
│   └── index.ts         # Entry point
├── config/              # Environment config
├── tests/               # Unit & integration tests
├── package.json
└── tsconfig.json
```

### Monorepo Project

```
my-monorepo/
├── apps/
│   └── api/             # Main API (same structure as standalone)
├── packages/
│   ├── eslint-config/   # Shared ESLint config
│   ├── typescript-config/ # Shared tsconfig
│   └── shared/          # Shared utilities & types
├── turbo.json
└── package.json
```

---

## 🎨 Custom Templates (`.rapid`)

RapidStack uses a custom template system with `.rapid` extension for dynamic code generation. This allows conditional logic, variable interpolation, and framework-specific code in a single template file.

### Template Syntax Example

```rapid
@language typescript
@framework express

import express from "express"
@if hasLogger
import { logger } from "./utils/logger"
@endif
@if hasAuth
import authRoutes from "./routes/auth.routes"
@endif

const app = express()

@if hasAuth
app.use("/api/auth", authRoutes)
@endif

app.get("/health", (req, res) => {
  @if hasLogger
  logger.info("Health check")
  @endif
  res.json({
    status: "ok",
    message: "@{projectName} API"
  })
})

export default app
```

### Available Directives

- `@language typescript|json` - Specify the language (required as first line)
- `@framework express|fastify` - Specify target framework
- `@if condition` / `@endif` - Conditional blocks
- `@stripTypes` / `@endStripTypes` - Strip TypeScript types for JS output

---

## 🎨 VSCode Extension for `.rapid` Files

RapidStack includes a custom VSCode extension for syntax highlighting, validation, and auto-completion of `.rapid` template files.

### ✨ Features

- 🎨 **Syntax Highlighting** - Color-coded directives, interpolations, and embedded TypeScript/JSON
- ✅ **Real-time Validation** - Catches unmatched `@if/@endif`, unclosed `@{variables}`, and missing `@language` declarations
- 🔧 **Auto-completion** - Bracket pairs, quotes, and directive blocks
- 📝 **IntelliSense** - Full TypeScript/JSON support within `.rapid` files

### 📦 Installation

#### **Option 1: Automatic (Recommended)**

1. Clone or open the RapidStack repository in VSCode
2. VSCode will prompt: _"This workspace has extension recommendations"_
3. Click **"Install All"**
4. Restart VSCode

#### **Option 2: Manual Installation**

1. Copy the `.vscode` folder from this repository to your project
2. Open any `.rapid` file
3. VSCode will automatically apply syntax highlighting

### 🎯 Extension Configuration

The extension is already configured in `.vscode/settings.json`:

```jsonc
{
  "files.associations": {
    "*.rapid": "rapid",
  },
  "editor.tokenColorCustomizations": {
    "textMateRules": [
      {
        "scope": "keyword.control.directive.metadata.rapid",
        "settings": { "foreground": "#8b5cf6", "fontStyle": "bold" },
      },
      {
        "scope": "keyword.control.directive.rapid",
        "settings": { "foreground": "#3b82f6", "fontStyle": "bold" },
      },
      {
        "scope": "variable.interpolation.rapid",
        "settings": { "foreground": "#f97316" },
      },
    ],
  },
}
```

### 🐛 Validation Features

The extension validates your `.rapid` files in real-time:

- **Missing `@language` declaration** on first line
- **Unmatched `@if`/`@endif` blocks**
- **Unmatched `@stripTypes`/`@endStripTypes` blocks**

Errors appear directly in the editor with red squiggly lines!

### 📚 Template Writing Guidelines

1. **Always start with `@language`**

```rapid
   @language typescript
```

2. **Use `@if` for conditional blocks**

```rapid
   @if hasAuth
   // auth-related code
   @endif
```

4. **Strip types for JavaScript output**

```rapid
   @stripTypes
   interface Config {
     port: number
   }
   @endStripTypes
```

---

## 📚 Documentation

- [Contributing Guide](./CONTRIBUTING.md) - How to contribute
- [Changelog](./CHANGELOG.md) - Version history

---

## 🤝 Contributing

I welcome contributions! Whether you're fixing a typo, adding a feature, or reporting a bug - all contributions are appreciated.

Check out the [Contributing Guide](./CONTRIBUTING.md) to get started.

### Development Setup

```bash
# Clone the repository
git clone https://github.com/gmpaliwal07/rapidstack-cli.git
cd rapidstack-cli

# Install dependencies
bun install

# Build the CLI
cd packages/cli
bun run build

# Test locally
cd rapidstack-cli
bun run rapid
```

---

## 📝 License

MIT © Gaurav Paliwal

---

## Supporting Packages

Built with:

- [Bun](https://bun.sh/) - Fast JavaScript runtime
- [Clack](https://github.com/natemoo-re/clack) - Beautiful CLI prompts
- [Turborepo](https://turbo.build/) - High-performance build system
- [TypeScript](https://www.typescriptlang.org/) - Type safety

---

## 🔗 Links

- 📦 [npm Package](https://www.npmjs.com/package/rapidstack-cli)
- 💻 [GitHub Repository](https://github.com/gmpaliwal07/rapidstack-cli)
- 🐛 [Report Issues](https://github.com/gmpaliwal07/rapidstack-cli/issues)
- 📋 [Changelog](./CHANGELOG.md)

---

## 💬 Get in Touch

- X: [@gmpaliwal21](https://twitter.com/gmpaliwal21)
- 📧 Email: <gmpaliwal21@gmail.com>
- 🌐 Website: [gauravpaliwal-dev.in](https://gauravpaliwal-dev.in)

---

**Made with ❤️ by [Gaurav Paliwal](https://github.com/gmpaliwal07)**

_If RapidStack helps you build faster, consider giving it a ⭐ on GitHub!_
# rapidstack-cli
