# @simplix-react-ext/simplix-boot-auth

**English** | [한국어](/ko/extensions/simplix-boot/packages/auth/README.md)

Spring Security authentication for `simplix-boot`. Wires token issue/refresh/revoke, proactive auto-refresh, cross-tab sync, and the SimpliX Boot response envelope into ready-to-use fetch functions and auth clients.

## Installation

```bash
pnpm add @simplix-react-ext/simplix-boot-auth
```

> **Prerequisites:** Requires `@simplix-react/api`, `@simplix-react/auth`, `@simplix-react/contract`, `@simplix-react/i18n`, and `zod` (`^4.0.0`) as peer dependencies.

## Usage

### Create the Auth Client

`createBootAuth()` is the high-level factory. You call it once at startup; it builds a bearer-scheme auth instance, a token store, and several fetch functions tuned for SimpliX Boot endpoints:

```ts
import { createBootAuth } from "@simplix-react-ext/simplix-boot-auth";

const {
  auth,
  authClient,
  store,
  baseFetch,
  rawAuthFetch,
  bootMutator,
  getToken,
} = createBootAuth({
  basePath: "/api/v1",
  refreshBeforeExpiry: 60,
});

// Log in: returns a TokenPair (does not persist tokens itself)
const tokens = await authClient.loginFn("admin", "secret");
auth.set(tokens);

// Read the current access token
const token = getToken();
```

By default the client schedules background token refresh (`autoSchedule`) only while the user is active on the page (`activityAware`), enables cross-tab logout/token sync with one shared refresh across tabs (`crossTabSync`), and redirects to `/login` when a refresh fails. Override any of these through `BootAuthOptions`.

### Wire the Boot Mutator into Domain Packages

`bootMutator` is an auth-wrapped fetch that also unwraps the SimpliX Boot envelope, so generated Boot domain packages receive the plain `body`:

![bootMutator wraps the auth fetch, which wraps baseFetch, so a request gets the bearer token and refresh, Boot error conversion and envelope unwrapping in that order](../../../../../assets/figures/pkg-simplix-boot-auth-fetch-layers.en.svg)

```ts
import { createBootAuth } from "@simplix-react-ext/simplix-boot-auth";

const { bootMutator } = createBootAuth();

// Pass bootMutator as the fetch function to a Boot domain contract.
// Each response is unwrapped from { type, message, body, ... } to its body.
const pets = await bootMutator<Pet[]>("/api/v1/pets", { method: "GET" });
```

### Use Tokens from an External Issuer

When tokens come from an external issuer such as an OpenID Connect provider, pass a `tokenClient`. Refreshing and revoking go through it, and `authClient.loginFn` throws, since signing in happens at the issuer:

```ts
import { createBootAuth } from "@simplix-react-ext/simplix-boot-auth";

const { auth } = createBootAuth({
  tokenClient: {
    refresh: (refreshToken) => oidc.refresh(refreshToken),
    revoke: (refreshToken) => oidc.revoke(refreshToken),
  },
  onExternalLogout: () => {
    window.location.href = "/login";
  },
});
```

### Upload and Download Attachments

`uploadWithProgress()` posts a `FormData` with XHR so it can report upload progress, and `fetchAttachmentBlob()` downloads a file as a `Blob`. Both send the auth headers and retry once after refreshing on a `401`:

```ts
const { uploadWithProgress, fetchAttachmentBlob } = createBootAuth();

const saved = await uploadWithProgress<{ id: string }>("/api/v1/attachments", formData, {
  onProgress: (percent) => setProgress(percent),
});
const blob = await fetchAttachmentBlob(`/api/v1/attachments/${saved.id}`);
```

### Wrap and Unwrap Envelopes

SimpliX Boot wraps every response in a `BootEnvelope`. Use `wrapEnvelope()` to produce one and `unwrapEnvelope()` to extract the `body`:

```ts
import { wrapEnvelope, unwrapEnvelope } from "@simplix-react-ext/simplix-boot-auth";

const wire = wrapEnvelope({ id: 1, name: "Rex" });
// { type: "SUCCESS", message: "OK", body: { id: 1, name: "Rex" }, timestamp, errorCode: null, errorDetail: null }

const body = unwrapEnvelope<{ id: number; name: string }>(wire);
// { id: 1, name: "Rex" }
```

### Validate Spring Page Responses

`pageOf()` extends the Spring `Page` schema with a typed `content` array for use in a contract:

```ts
import { z } from "zod";
import { pageOf } from "@simplix-react-ext/simplix-boot-auth";

const petSchema = z.object({ id: z.number(), name: z.string() });
const petPageSchema = pageOf(petSchema);

const page = petPageSchema.parse(response);
// page.content: { id: number; name: string }[]
// page.totalElements, page.totalPages, page.first, page.last, ...
```

### Mock Auth Endpoints

The `/mock` subpath provides `createAuthMock()`, which returns a `MockDomainConfig` of MSW handlers for token and user endpoints:

```ts
import { createAuthMock } from "@simplix-react-ext/simplix-boot-auth/mock";

const authMock = createAuthMock({
  basePath: "/api/v1",
  users: {
    admin: {
      user: {
        userId: "1",
        username: "admin",
        displayName: "Admin",
        email: "admin@example.com",
        roles: [{ roleCode: "ROLE_ADMIN", roleName: "Admin" }],
        isSuperAdmin: true,
      },
      permissions: {
        permissions: { Pet: ["list", "view"] },
        roles: [{ roleCode: "ROLE_ADMIN", roleName: "Admin" }],
        isSuperAdmin: true,
      },
      password: "admin",
    },
  },
});
```

## API Reference

### `createBootAuth(options?)`

Creates a SimpliX Boot auth setup: a bearer-scheme `AuthInstance`, a token store, an auth client, and Boot-aware fetch functions.

**Options (`BootAuthOptions`):**

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `storePrefix` | `string` | `"simplix:"` | Key prefix for the default `localStorage` token store |
| `store` | `TokenStore` | `localStorageStore(storePrefix)` | Custom token store |
| `basePath` | `string` | `"/api/v1"` | Base path for auth endpoints |
| `userInfoEndpoint` | `string` | `"/user/me"` | Address of the signed-in user's information, joined to `basePath`; `authClient.userInfoFn` reads it |
| `fetchFn` | `FetchFn` | `createBootHttpFetch(fetchOptions)` | Base fetch used for token requests |
| `fetchOptions` | `BootFetchOptions` | - | Options forwarded to the default `createBootHttpFetch` |
| `refreshBeforeExpiry` | `number` | `60` | Seconds before access-token expiry to trigger a proactive refresh |
| `onRefreshFailure` | `(error: Error) => void` | redirect to `/login` | Called when a refresh fails (after tokens are cleared) |
| `maxRetries` | `number` | - | Max retries forwarded to the auth config |
| `rawFetchOptions` | `{ baseUrl?: string }` | - | When set, builds `rawAuthFetch` for non-Boot specs (401 retry, no Boot error handling) |
| `autoSchedule` | `boolean` | `true` | Background token auto-refresh |
| `crossTabSync` | `boolean` | `true` | Cross-tab logout/token sync and one shared refresh across tabs |
| `accountIdOf` | `(userInfo: unknown) => string \| null \| undefined` | - | Reads the account's id out of the answer of `userInfoEndpoint`, which keeps one page to one account (see below) |
| `onAccountChanged` | `() => boolean \| void` | reload | Called when another account signed in on this browser. Leave the page here, or answer `false` to go on as the new account |
| `activityAware` | `boolean` | `true` in a browser | Background refresh runs only while the user is active on the page |
| `onExternalLogout` | `() => void` | - | Called after another tab signed out and this tab's tokens were cleared |
| `tokenClient` | `ExternalTokenClient` | - | Refreshes and revokes tokens issued by an external issuer; `loginFn` then throws |

**Behavior:**

- The refresh flow POSTs to `${basePath}/auth/token/refresh` with an `X-Refresh-Token` header, using `baseFetch` directly (it does not pass through the auth wrapper).
- `onRefreshFailure` is wrapped so that stale tokens are cleared before the user callback runs, preventing an infinite refresh loop on page reload.
- When `rawFetchOptions` is omitted, `rawAuthFetch` falls back to `baseFetch`.
- When `crossTabSync` is enabled, an external logout in another tab clears this instance's tokens and then calls `onExternalLogout`.
- With `accountIdOf`, the account's id is stored beside the tokens. A sign-in asks `userInfoEndpoint` for it with the tokens just issued. A tab that finds another account's tokens, through the `storage` event, when it becomes visible again or before it sends a request, sends nothing more (the request is rejected with an `AuthError` of code `ACCOUNT_CHANGED`) and calls `onAccountChanged`. Without `accountIdOf` every changed token is taken for a refresh.
- When `tokenClient` is set, `refreshFn` calls `tokenClient.refresh(refreshToken)` and `revokeFn` calls `tokenClient.revoke(refreshToken)` instead of the Boot endpoints.

**Returns (`BootAuthResult`):**

| Field | Type | Description |
| --- | --- | --- |
| `auth` | `AuthInstance` | Auth instance from `@simplix-react/auth` |
| `authClient` | `BootAuthClient` | Login / refresh / revoke / user-info functions |
| `store` | `TokenStore` | The resolved token store |
| `baseFetch` | `FetchFn` | Base fetch with Boot error conversion (no envelope unwrap) |
| `rawAuthFetch` | `FetchFn` | Auth-wrapped fetch without Boot error handling (401 retry + proactive refresh) |
| `bootMutator` | `FetchFn` | Auth-wrapped fetch with Boot envelope unwrapping (for Boot domain packages) |
| `getToken` | `() => string \| null` | Reads the current access token from the store |
| `settleAccount` | `(accountId: string) => void` | Names the account of a session stored before accounts were kept, from the first answer that names it |
| `uploadWithProgress` | `<T>(url: string, formData: FormData, opts?: { onProgress?: (percent: number) => void; signal?: AbortSignal }) => Promise<T>` | XHR multipart upload with progress, auth headers, 401 refresh-retry and envelope unwrapping |
| `fetchAttachmentBlob` | `(url: string) => Promise<Blob>` | Authenticated blob download with 401 refresh-retry |

### `createBootHttpFetch(options?)`

Creates a `FetchFn` that performs HTTP requests and converts non-OK responses into an `ApiResponseError`. It does **not** unwrap the envelope.

**Options (`BootFetchOptions`):**

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `baseUrl` | `string` | - | Base URL prepended to request paths |
| `getToken` | `() => string \| null` | - | Supplies the bearer token for the `Authorization` header |

**Behavior:**

- On an error response, the body is converted with `bootResponseAdapter.toError(body, status)` and thrown.

### `bootResponseAdapter`

An adapter object with a single `toError(raw, status)` method that maps a Boot error response into an `ApiResponseError`.

**Behavior:**

- When `raw` is an object containing a `type` field, it is treated as a `BootEnvelope` and its `type`, `message`, `timestamp`, `errorCode`, and `errorDetail` are carried onto the error.
- Otherwise a generic `ApiResponseError(status, "ERROR", "HTTP {status}", <now>)` is produced.

### `wrapEnvelope(body)`

Wraps a value into a success `BootEnvelope`.

**Parameters:**

| Parameter | Type | Description |
| --- | --- | --- |
| `body` | `T` | The payload to wrap |

Returns a `BootEnvelope<T>` with `type: "SUCCESS"`, `message: "OK"`, the current `timestamp`, and `errorCode`/`errorDetail` set to `null`.

### `unwrapEnvelope(wire)`

Extracts the `body` from a `BootEnvelope`.

**Parameters:**

| Parameter | Type | Description |
| --- | --- | --- |
| `wire` | `unknown` | A `BootEnvelope` or a raw value |

**Behavior:**

- If `wire` is a Boot envelope (an object with `type` and either `body` or both `message` and `timestamp`) and its `type` is not `"SUCCESS"`, an `ApiResponseError` is thrown with status `400`.
- If `wire` is a `"SUCCESS"` envelope, its `body` is returned.
- If `wire` is not an envelope, it is returned unchanged.

### `envelopeSchema(bodySchema)`

Builds a Zod schema for a `BootEnvelope` with the given `bodySchema` for the `body` field. The resulting schema validates `type`, `message`, `body`, `timestamp`, and the optional/nullable `errorCode` and `errorDetail`.

```ts
import { z } from "zod";
import { envelopeSchema } from "@simplix-react-ext/simplix-boot-auth";

const petEnvelopeSchema = envelopeSchema(z.object({ id: z.number() }));
```

### `pageOf(itemSchema)`

Extends `springPageSchema` with a `content: itemSchema[]` field, producing a schema for a Spring `Page` of the given item type.

**Parameters:**

| Parameter | Type | Description |
| --- | --- | --- |
| `itemSchema` | `z.ZodType` | Schema for a single page item |

### `springPageSchema`

A Zod schema for Spring `Page` pagination metadata (`totalPages`, `totalElements`, `first`, `last`, `size`, `number`, `numberOfElements`, `empty`, and the optional `sort` / `pageable` objects). It does not include `content`; use `pageOf()` to add it.

### `createAuthMock(options)`

Available from the `@simplix-react-ext/simplix-boot-auth/mock` subpath. Returns a `MockDomainConfig` of MSW handlers covering token issue/refresh/revoke, `user/me`, `user/me/permissions`, and public permissions.

**Options (`AuthMockOptions`):**

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `basePath` | `string` | `"/api/v1"` | Base path for the mocked endpoints |
| `userInfoEndpoint` | `string` | `"/user/me"` | Address the user's information is answered on, joined to `basePath` |
| `permissionsEndpoint` | `string` | `` `${userInfoEndpoint}/permissions` `` | Address the user's permissions are answered on, joined to `basePath` |
| `users` | `Record<string, MockUserProfile>` | - | Username-keyed mock user profiles |

**Behavior:**

- `POST ${basePath}/auth/token/issue` validates the `Authorization: Basic` header against the matching user's `password` and returns a token response on success, otherwise `401`.
- Authenticated handlers (`user/me`, `user/me/permissions`) read the username from the `Bearer mock-access-<username>-...` token and wrap responses in a Boot envelope.
- `GET ${basePath}/public/user/permissions` returns an empty permissions envelope.

### Schemas

Re-exported from `schemas.js`. Each is a Zod schema you can compose into a contract.

| Export | Shape |
| --- | --- |
| `loginInputSchema` | `{ username: string; password: string }` |
| `tokenResponseSchema` | `{ accessToken; refreshToken; accessTokenExpiry; refreshTokenExpiry }` (all strings) |
| `roleSchema` | `string \| { roleCode: string; roleName: string }` |
| `userProfileSchema` | `{ userId; username; displayName; email; roles: roleSchema[]; isSuperAdmin }` |
| `permissionsSchema` | `{ permissions: Record<string, string[]>; roles: roleSchema[]; isSuperAdmin }` |

## Types

### `BootAuthOptions`

See [createBootAuth options](#createbootauthoptions) above.

### `BootAuthClient`

```ts
interface BootAuthClient {
  loginFn: (username: string, password: string) => Promise<TokenPair>;
  refreshFn: () => Promise<TokenPair>;
  revokeFn: () => Promise<void>;
  userInfoFn: () => Promise<unknown>;
}
```

`loginFn` POSTs Basic-auth credentials (with the current request locale as `Accept-Language`) to `${basePath}/auth/token/issue` and returns the parsed `TokenPair`, with the `accountId` where `accountIdOf` is given. It does not persist tokens: call `auth.set(...)` to store them. `revokeFn` POSTs to `${basePath}/auth/token/revoke` with the refresh token in `X-Refresh-Token`. `userInfoFn` fetches `${basePath}${userInfoEndpoint}` (`/api/v1/user/me` by default) and returns the unwrapped envelope body.

### `ExternalTokenClient`

```ts
interface ExternalTokenClient {
  refresh(refreshToken: string): Promise<TokenPair>;
  revoke?(refreshToken: string | null): Promise<void>;
}
```

### `BootAuthResult`

See [createBootAuth returns](#createbootauthoptions) above.

### `BootFetchOptions`

```ts
interface BootFetchOptions {
  baseUrl?: string;
  getToken?: () => string | null;
}
```

### `BootEnvelope`

```ts
interface BootEnvelope<T = unknown> {
  type: string;
  message: string;
  body: T;
  timestamp: string;
  errorCode?: string | null;
  errorDetail?: ErrorDetail | null;
}
```

### `SpringPage`

```ts
type SpringPage<T> = {
  content: T[];
  totalPages: number;
  totalElements: number;
  first: boolean;
  last: boolean;
  size: number;
  number: number;
  numberOfElements: number;
  empty: boolean;
};
```

### `ErrorDetail`

```ts
type ErrorDetail =
  | Array<{ field: string; message: string }>
  | Record<string, unknown>;
```

## Error Handling

This package surfaces backend failures as a single `ApiResponseError`.

`ApiResponseError` extends `Error` and carries the structured fields of a Boot error response:

| Field | Type | Description |
| --- | --- | --- |
| `status` | `number` | HTTP status code |
| `type` | `string` | Boot response type (for example `"ERROR"`) |
| `errorMessage` | `string` | Human-readable message (also the `Error.message`) |
| `timestamp` | `string` | ISO timestamp from the response |
| `errorCode` | `string \| undefined` | Optional application error code |
| `errorDetail` | `ErrorDetail \| undefined` | Optional field-level details or a free-form record |

Errors surface from two paths:

- **Transport errors:** `createBootHttpFetch()` calls `bootResponseAdapter.toError(body, status)` on any non-OK response and throws the resulting `ApiResponseError`. `baseFetch` (and therefore `createBootAuth`'s token calls) uses this fetch.
- **Envelope errors:** `unwrapEnvelope()` throws an `ApiResponseError` (status `400`) when a response envelope's `type` is not `"SUCCESS"`. `bootMutator` unwraps every response, so a non-success envelope propagates as an `ApiResponseError` to the caller.

Catch `ApiResponseError` at the call site to read `status`, `errorCode`, and `errorDetail` for user-facing messaging.

```ts
import { ApiResponseError } from "@simplix-react-ext/simplix-boot-auth";

try {
  await bootMutator("/api/v1/pets", { method: "GET" });
} catch (error) {
  if (error instanceof ApiResponseError) {
    console.error(error.status, error.errorCode, error.errorDetail);
  }
}
```

## Related

- [simplix-boot extension overview](/en/extensions/simplix-boot/README.md)
- [@simplix-react-ext/simplix-boot-access](/en/extensions/simplix-boot/packages/access/README.md)

---

<p class="page-source"><a href="https://github.com/simplix-framework/simplix-react/blob/main/extensions/simplix-boot/packages/auth/README.md" target="_blank" rel="noopener noreferrer">Edit on GitHub</a></p>
