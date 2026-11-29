<p align="center">
  <img src="assets/simplix-logo.png" alt="simplix-react" width="200" />
</p>

# SimpliX React

**English** | [한국어](/ko/packages/simplix-react/README.md)

[![npm version](https://img.shields.io/npm/v/simplix-react.svg)](https://www.npmjs.com/package/simplix-react)
[![license](https://img.shields.io/npm/l/simplix-react.svg)](https://github.com/simplix-framework/simplix-react/blob/main/LICENSE)

Meta package that installs all `@simplix-react/*` packages in one dependency.

## Installation

```bash
pnpm add simplix-react
```

### pnpm Configuration

pnpm uses strict dependency resolution. To import from `@simplix-react/*` sub-packages, add this to your `.npmrc`:

```ini
public-hoist-pattern[]=@simplix-react/*
```

> Projects created with `simplix-react init` include this configuration automatically.

This single install provides:

| Package | Description |
| --- | --- |
| `@simplix-react/contract` | Zod-based type-safe API contract definitions |
| `@simplix-react/api` | Orval mutator singleton for domain packages |
| `@simplix-react/react` | React Query hooks derived from contracts |
| `@simplix-react/form` | TanStack Form hooks derived from contracts |
| `@simplix-react/ui` | CRUD scaffolding UI components and compound patterns |
| `@simplix-react/auth` | Authentication middleware (Bearer, API Key, OAuth2) |
| `@simplix-react/access` | CASL-based authorization and access control |
| `@simplix-react/mock` | MSW handlers + in-memory stores |
| `@simplix-react/i18n` | i18next-based internationalization |
| `@simplix-react/calendar` | Calendar components (month, week, day, year, agenda, gantt, timeline and heatmap views) |
| `@simplix-react/gantt-core` | Framework-free project scheduling engine |
| `@simplix-react/gantt` | Project Gantt chart for React on the scheduling engine |
| `@simplix-react/process-core` | Framework-free procedure model |
| `@simplix-react/process` | Procedure lanes for React on the procedure model |
| `@simplix-react/cli` | Project scaffolding and validation CLI |
| `@simplix-react/testing` | Test utilities (mock clients, query wrappers) |

## Usage

Import directly from individual packages:

```ts
import { defineApi, simpleQueryBuilder } from "@simplix-react/contract";
import { deriveEntityHooks } from "@simplix-react/react";
import { deriveEntityFormHooks } from "@simplix-react/form";
import { createAuth, bearerScheme } from "@simplix-react/auth";
import { deriveMockHandlers } from "@simplix-react/mock";
import { I18nextAdapter } from "@simplix-react/i18n";
```

## Selective Installation

If you only need specific packages, install them individually:

```bash
pnpm add @simplix-react/contract @simplix-react/react
```

## Documentation

- [Getting Started](https://github.com/simplix-framework/simplix-react/blob/main/docs/en/getting-started/overview.md)
- [API Reference](https://github.com/simplix-framework/simplix-react/tree/main/docs/api)

## License

SimpleCORE License 1.0 (SCL-1.0). See [LICENSE](https://github.com/simplix-framework/simplix-react/blob/main/LICENSE); a Korean translation is in [LICENSE_KO](https://github.com/simplix-framework/simplix-react/blob/main/LICENSE_KO).

---

<p class="page-source"><a href="https://github.com/simplix-framework/simplix-react/blob/main/packages/simplix-react/README.md" target="_blank" rel="noopener noreferrer">Edit on GitHub</a></p>
