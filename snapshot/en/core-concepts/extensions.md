# Extensions

**English** | [한국어](/ko/core-concepts/extensions.md)

## Overview

Extensions provide environment-specific implementations for the abstract interfaces defined by core simplix-react packages. While core packages (`packages/`) are designed to be universally applicable and environment-agnostic, extensions address the needs of particular backend platforms, server frameworks, or infrastructure setups.

The core insight is that simplix-react's core packages define _what_ needs to happen (authenticate a user, check permissions, generate code from an OpenAPI spec), but not _how_ it happens for a specific backend. Extensions bridge this gap by implementing the abstract contracts for a concrete environment, keeping your application code portable across backends.

## How It Works

Extensions follow a provider pattern: core packages define abstract interfaces, and extensions supply concrete implementations.

![Core packages define the interfaces, the simplix-boot auth and access packages implement them for Spring Boot and the CLI plugin registers with the CLI, so components and hooks depend only on the interfaces](../../assets/figures/concepts-extensions-provider-pattern.en.svg)

| Core package | Interface | simplix-boot package | Implementation |
| --- | --- | --- | --- |
| `@simplix-react/auth` | `AuthInstance`, `TokenPair`, `FetchFn` | `@simplix-react-ext/simplix-boot-auth` | `createBootAuth()` |
| `@simplix-react/access` | `AccessAdapter`, `AccessPolicy` | `@simplix-react-ext/simplix-boot-access` | `createSpringAccessAdapter()`, `createBootAccessPolicy()` |
| `@simplix-react/cli` | `registerPlugin()`, `registerSchemaAdapter()` | `@simplix-react-ext/simplix-boot-cli-plugin` | `simplixBootNaming`, `bootSchemaAdapter` |

`simplix-boot-cli-plugin` implements no interface: its entry point registers with the CLI through `registerPlugin()` and `registerSchemaAdapter()`.

Your components and hooks depend on core interfaces, and the application's bootstrap file imports the extension and wires in its implementation. If you later switch backends (e.g., from Spring Boot to a different framework), you swap the extension; your components and hooks remain unchanged.

### Naming Convention

Backend extension packages follow the `@simplix-react-ext/` scope prefix:

```text
@simplix-react-ext/<extension>-<sub-package>
```

For example, the simplix-boot extension produces:

- `@simplix-react-ext/simplix-boot-auth`
- `@simplix-react-ext/simplix-boot-access`
- `@simplix-react-ext/simplix-boot-cli-plugin`
- `@simplix-react-ext/simplix-boot-stream`
- `@simplix-react-ext/simplix-boot-utils`

The native extension, which targets React Native rather than a backend, uses its own scopes: `@simplix-react-native/*` for its core packages, `@simplix-react-native-ext/*` for device-layer packages, and the meta package `simplix-react-native`.

### Directory Structure

Extensions live under `extensions/` in the monorepo root. Each extension is a standalone pnpm workspace with its own sub-packages:

```text
simplix-react/
  packages/                         # Core packages (universal)
    auth/                           #   Abstract auth interfaces
    access/                         #   Abstract access control
    cli/                            #   CLI with plugin registry
    ...
  extensions/                       # Environment-specific implementations
    simplix-boot/                   #   Spring Boot adapters
      package.json                  #     Extension version (private: true)
      packages/
        auth/                       #     Boot authentication
        access/                     #     Boot access control
        cli-plugin/                 #     CLI spec profile
        stream/                     #     SSE streaming hooks
        utils/                      #     Boot-specific utilities
```

### Workspace Registration

Extension sub-packages are registered in the root `pnpm-workspace.yaml` so they participate in the monorepo's build and dependency graph:

```yaml
packages:
  - packages/*
  - apps/*
  - extensions/simplix-boot/packages/*
  - extensions/native/packages/*
```

This allows `pnpm build`, `pnpm test`, and Turborepo pipelines to include extension packages automatically.

### Peer Dependency Model

Extension packages declare the core packages they build on as `peerDependencies` rather than direct dependencies. This avoids version duplication and ensures the extension uses the same instance of the core package as the consuming application:

```json
{
  "peerDependencies": {
    "@simplix-react/auth": "workspace:*",
    "@simplix-react/contract": "workspace:*"
  }
}
```

The consuming application installs both the core package and the extension. The extension resolves the core package from the consumer's `node_modules`, guaranteeing a single shared instance.

### CLI Plugin Loading

The CLI is backend-agnostic and hardcodes no extension. Each project declares which extension plugins to load through the `plugins` field of `simplix.config.ts`:

```ts
// simplix.config.ts
import { defineConfig } from "@simplix-react/cli";

export default defineConfig({
  plugins: ["@simplix-react-ext/simplix-boot-cli-plugin"],
  // ...
});
```

At startup, the CLI reads `config.plugins` and dynamically imports each declared module. A plugin's entry point calls `registerPlugin()` and `registerSchemaAdapter()` from `@simplix-react/cli`, registering its spec profile and schema adapter into the CLI's global registry. If an `openapi` spec references a `profile` whose plugin is not listed (or cannot be resolved), the `openapi` command reports an error and exits rather than generating incorrect code.

This keeps the CLI free of any compile-time knowledge of extensions: any extension can add CLI capabilities by publishing a plugin package, and consuming projects opt in by listing it in `plugins`.

## Available Extensions

### simplix-boot (Spring Boot)

Adapters for SimpliX, a Spring Boot-based backend framework by SimpleCORE Inc. Implements simplix-react core interfaces for SimpliX's Spring Security APIs.

| Package | Core Package | Description |
| --- | --- | --- |
| `@simplix-react-ext/simplix-boot-auth` | `@simplix-react/auth` | Spring Security authentication: token issue/refresh/revoke, user profile, Boot envelope handling, `ApiResponseError` |
| `@simplix-react-ext/simplix-boot-access` | `@simplix-react/access` | Spring Security authorization: permission-to-CASL conversion, `AccessAdapter` implementation |
| `@simplix-react-ext/simplix-boot-cli-plugin` | `@simplix-react/cli` | CLI spec profile: Boot naming strategy, response adapter (envelope format), schema adapter (envelope unwrapping) |
| `@simplix-react-ext/simplix-boot-stream` | (standalone, React) | SSE streaming: `StreamProvider`, `useStreamSubscription`, `useStreamStatus`, stale-data detection |
| `@simplix-react-ext/simplix-boot-utils` | `@simplix-react/api` | Boot-specific utilities such as `resolveBootEnum()` for handling Spring enum objects |

The auth package provides `createBootAuth()`, which wires up Bearer token authentication with automatic refresh, cross-tab sync, and Boot envelope unwrapping in a single call. The access package provides `createSpringAccessAdapter()` and `createBootAccessPolicy()`, which convert Spring Security permission responses into CASL rules. The CLI plugin registers a `simplix-boot` spec profile so `simplix-react openapi` can generate domain packages from Boot-style OpenAPI specs.

### native (React Native)

A mobile UI kit, Expo runtime glue, and device-layer packages (capture, kiosk, QR, signature) for React Native apps built with Expo. It is a separate workspace under `extensions/native/`; see [its README](/en/extensions/native/README.md).

## Creating a New Extension

To create an extension for a new backend environment:

1. **Create the directory structure** under `extensions/<extension-name>/` with a private `package.json` that holds the extension's version, and a `packages/` directory. Do not add a `pnpm-workspace.yaml` to the extension: pnpm resolves the `catalog:` dependencies of its sub-packages from the root catalog, and a nested workspace file has none.

2. **Register in root workspace** by adding `"extensions/<extension-name>/packages/*"` to the root `pnpm-workspace.yaml`.

3. **Implement sub-packages** that provide concrete implementations of core interfaces. Each sub-package declares the relevant core package as a `peerDependency`.

4. **For CLI integration**, create a CLI plugin package whose entry point calls `registerPlugin()` and `registerSchemaAdapter()`. Consuming projects load it by adding its package name to the `plugins` array in their `simplix.config.ts`.

5. **Follow the naming convention**: `@simplix-react-ext/<extension-name>-<sub-package>`.

Extensions participate in the root Turborepo pipeline automatically:

```bash
# Build all (including extensions)
pnpm build

# Test a specific extension package
pnpm --filter @simplix-react-ext/simplix-boot-access test
```

## Design Decisions

### Why Separate from Core?

Core packages must remain environment-agnostic to serve all users. Embedding Spring Boot-specific logic in `@simplix-react/auth` would force non-Boot users to carry irrelevant code and dependencies. Extensions keep the core lean while providing full-featured integrations for specific backends.

### Why Peer Dependencies?

Peer dependencies prevent version duplication. If an extension bundled its own copy of `@simplix-react/auth`, the application would have two separate auth instances, one from the app and one from the extension, leading to split state and subtle bugs. Peer dependencies guarantee a single shared instance.

### Why Config-Driven Plugin Loading?

A static import would make the CLI depend on every extension at build time. Instead, each project declares the plugins it needs in `simplix.config.ts`, and the CLI dynamically imports them at startup. This keeps the CLI backend-agnostic (no hardcoded extension names) with a minimal dependency footprint, while still failing loudly when a referenced spec profile's plugin is missing.

## Related

- [Extensions Guide](/en/guides/extensions.md): how to set up and use the Boot extension
- [Authentication Architecture](/en/core-concepts/authentication.md): core auth design that extensions implement
- [API Contracts](/en/core-concepts/api-contracts.md): how contracts and `fetchFn` interact

---

<p class="page-source"><a href="https://github.com/simplix-framework/simplix-react/blob/main/docs/en/core-concepts/extensions.md" target="_blank" rel="noopener noreferrer">Edit on GitHub</a></p>
