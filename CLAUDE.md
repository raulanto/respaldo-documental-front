# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Angular 22 (zoneless, SSR-ready) front end for a document-management / internal-blog
platform ("Resguardo Documental"). Talks to a .NET backend documented in `api_doc.md`
and `swagger.json` at the repo root — consult those when wiring a new endpoint or
checking the exact request/response shape.

## Commands

```bash
npm start            # ng serve, development config
npm run start:dev    # NG_APP_ENV=dev   ng serve
npm run start:qa     # NG_APP_ENV=qa    ng serve
npm run start:prod   # NG_APP_ENV=prod  ng serve

npm run build         # production build
npm run build:dev / :qa / :prod / :test

npm test              # ng test (Vitest runner via @angular/build:unit-test)
```

Running a single test file or matching test names:

```bash
ng test --include src/app/features/blogs/models/blog.models.spec.ts
ng test --filter "normalizeBlog"   # regex against suite/test names
ng test --watch=false              # single run, no watch (e.g. for CI)
```

There is no lint script configured in `package.json` or `angular.json`.

## Environment variables

Env vars are loaded by `@ngx-env/builder` (not Angular's own `fileReplacements`
environments, though those exist too) from `.env`, `.env.dev`, `.env.qa`, `.env.prod`
based on `NG_APP_ENV`. Any var must be prefixed `NG_APP_` to be exposed, and is read
via `process.env.NG_APP_*` inside `src/environments/environment*.ts`, then consumed
app-wide as `environment.NG_APP_URL_AUTH` etc. (see `@env/environment` path alias).

## Path aliases (tsconfig.json)

- `@/*` → `src/app/*`
- `@core/*` → `src/app/core/*`
- `@shared/*` → `src/app/shared/*`
- `@env/*` → `src/environments/*`
- `@components/*` → `src/app/components/*`

Prefer these over relative `../../..` imports.

## Architecture

### Bootstrap (`src/app/app.config.ts`)

- Zoneless (`provideZonelessChangeDetection`), SSR hydration with event replay, locale
  forced to `es-MX`.
- `provideAppInitializer` calls `AuthStore.refresh()` before the router evaluates any
  guard, so a page reload can rehydrate the session from the stored refresh token
  before route guards run.
- The global `HttpClient` uses `withFetch()`. The order of the three interceptors is
  load-bearing — it mirrors the comments in `app.config.ts`:
  1. `authInterceptor` — attaches `Authorization: Bearer <token>` (request side, outermost).
  2. `errorInterceptor` — handles `403`, `0` (no connection), and post-refresh `401`.
  3. `refreshInterceptor` — catches `401`, calls `/Auth/refresh` once (de-duped via a
     shared in-flight promise so N parallel 401s only trigger one refresh call), retries
     the original request with `X-Auth-Retried` set, and is innermost on the response path.

### Auth (`core/store/auth.store.ts`, `core/guards/*`, `core/interceptors/*`)

`AuthStore` is a plain `@Injectable({ providedIn: 'root' })` signal store (not NgRx):
access token lives only in memory (`signal`, lost on reload — hence the app
initializer refresh), refresh token is persisted to `localStorage` under `pui_rt`.
`roles()`/`permissions()` are derived (`computed`) from the logged-in `UserProfile`,
lower-cased for case-insensitive checks.

Guards, all under `core/guards/`:
- `authGuard` / `authChildGuard` — require a session; try `auth.refresh()` once before
  redirecting to `/` with `?returnUrl=`.
- `publicGuard` — bounce an already-authenticated admin/cartera/administrador user away
  from public pages.
- `adminGuard` / `strictAdminGuard` — coarse role gates (`admin`/`cartera`/`administrador`
  vs. `admin`/`administrador` only).
- `permissionGuard` — the one actually used on feature routes. Reads
  `route.data['permission']` (a string or `string[]`) and checks it against
  `AuthStore.hasPermission()`. Permission keys are centralized in constants —
  `BLOG_PERMISSIONS` (`features/blogs/models/blog-permissions.ts`) and
  `ADMIN_MANAGEMENT_PERMISSIONS` (`core/models/auth.model.ts`) — add new permission
  strings there rather than inlining them in a route file.

### Routing (`app.routes.ts` → feature `*.routes.ts`)

- `/auth` — public login/register.
- `/blog/:slug` and `/blog/compartido/:token` — public blog reading, no `authGuard`.
- `/blogs/*` and `/dashboard/*` — private, behind `authGuard`; most individual routes
  additionally set `canActivate: [permissionGuard]` with a `data.permission`.
- `/dashboard` loads `DashboardLayout` as a shell and mounts `dashboard.routes.ts` as
  children. `dashboard.routes.ts` builds `/manuales`, `/procedimientos`, `/politicas`
  (each with `/recientes` and `/todos`) via a `documentSectionRoutes()` helper that
  reuses `BlogListPage` with a different `data.category` (`BlogCategory`) per section —
  blogs, manuals, procedures and policies are the same underlying entity filtered by
  category, not separate features.
- Blog editor routes (`nuevo`, `nuevo/:categoria`, `:id/editar`) re-provide `HttpClient`
  scoped to just those routes with `withXhr()` instead of the app-wide `withFetch()`,
  because the Fetch backend doesn't emit upload-progress events and the editor needs
  them for media uploads (see `blogEditorProviders()` in `blogs.routes.ts`).
- Any route that renders or edits blog Markdown must include
  `provideBlogMarkdown()` (from `markdown-preview.providers.ts`) in its `providers` —
  it's not provided globally.

### Markdown pipeline (`features/blogs/components/markdown-*`)

Built on `ngx-markdown`/`marked`, configured per-route by `provideBlogMarkdown()`:
- Raw HTML written inside the Markdown (`<br>`, `<u>`, `<details>`, tables, inline
  `style`, …) IS rendered (default `marked` renderer). Security relies entirely on the
  sanitizer below, which always runs on the final HTML.
- Custom `marked` extensions add project-specific syntax: video embeds
  (`video-markdown.extension`, restricted to the API's own origin), text alignment
  (`text-alignment-markdown.extension`), and page breaks (`page-break-markdown.extension`).
- `markdown-html-sanitizer.ts` is the `SANITIZE` token for `ngx-markdown`. It parses in an
  inert document (never `document.createElement` + `innerHTML`, which would fire `onerror`),
  then runs Angular's `DomSanitizer` with three allow-listed exceptions: video iframes
  (regenerated, never the author's), KaTeX trees (only if every tag/attribute is one KaTeX
  emits — raw HTML can forge `.katex`), and inline `style` (presentational properties only,
  no `url()`/`expression`). `target="_blank"` links get `rel="noopener noreferrer"`.
- When adding new Markdown syntax, follow this pattern (a `marked` extension +
  allow-listing its output in the sanitizer) rather than relaxing the sanitizer broadly.

### API conventions

Every backend response is `ApiResponse<T>` (`core/models/auth.model.ts`):
`{ success, message, data, errors, pagination, timestamp }`. API services
(`*.api.ts`, one per resource, `providedIn: 'root'`) check `response.success` and throw
`response.message` on failure rather than relying on HTTP status alone — a success can
still carry `success: false` with a 200. Paginated list endpoints return
`pagination: { page, pageSize, totalItems, totalPages, hasNextPage, hasPreviousPage }`;
some endpoints instead nest an `items`/`total` shape inside `data` (see
`BlogsApi.listPendingValidationVersions` for the normalization needed in that case).

### UI primitives (`shared/ui/components/*`)

A self-built component library on top of Angular Material/CDK, not a wrapper-component
kit: primitives like `AppButtonComponent` are attribute directives applied to native
elements (`selector: 'button[appButton], a[appButton]'`) so native semantics/behavior
(focus, Enter/Space activation, form submit) are preserved, with CDK `FocusMonitor` used
to apply keyboard-only focus styling. Follow this pattern — attribute selector on the
native element, not a wrapping component — for new form/interactive primitives here.
`shared/core/provider/providezard.ts` registers custom `EVENT_MANAGER_PLUGINS` (e.g. a
debounced event plugin) used by this component set.

### Misc

- The `nombre` library project declared in `angular.json` has no corresponding
  `projects/nombre` directory — it's unused scaffolding, not a real dependency.
- `.env*` files hold only the backend base URL (`NG_APP_URL_AUTH`); `.env` and `.env.dev`
  are gitignored, `.env.prod` is committed.
