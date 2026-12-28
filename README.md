# Resguardo Documental

Front end en Angular para **Centro de Integridad Operativa**, la plataforma interna de gestión documental y blog corporativo: manuales, procedimientos, políticas, circulares y blogs, con flujo de revisión/validación, control de visibilidad por área/cargo, plantillas de diseño y enlaces para compartir.

Consume un backend .NET documentado en [`api_doc.md`](./api_doc.md) y [`swagger.json`](./swagger.json) — revísalos antes de integrar un endpoint nuevo.

## Stack

- **Angular 22**, standalone components, señales (`signal`/`computed`), *zoneless* (`provideZonelessChangeDetection`), SSR-ready.
- **Angular Material / CDK** como base de un set de componentes propio en `shared/ui`.
- **ngx-markdown** + `marked` con extensiones propias (video, alineación de texto, saltos de página) para el contenido en Markdown.
- **CodeMirror 6** para el editor de Markdown.
- `@ngx-env/builder` para variables de entorno (`.env*`), no los *environments* nativos de Angular.

## Requisitos

- Node.js y npm (el proyecto fija `npm@10.9.8` como `packageManager`).
- Acceso a la API (`NG_APP_URL_AUTH`) — por defecto `http://localhost:5227/api` en desarrollo.

## Puesta en marcha

```bash
npm install
npm start            # ng serve, configuración development
```

La app queda disponible en `http://localhost:4200/`.

### Variables de entorno

Los valores se leen de `.env`, `.env.dev`, `.env.qa` o `.env.prod` según `NG_APP_ENV`, y solo las variables con prefijo `NG_APP_` quedan expuestas a la app (ver `src/environments/environment.ts`). Hoy la única variable es la URL base de la API:

```
NG_APP_URL_AUTH=http://localhost:5227/api
```

`.env` y `.env.dev` están en `.gitignore`; `.env.prod` sí está versionado.

> Los scripts `start:dev`/`start:qa`/`start:prod`/`build:*` usan `set VAR=valor&&`, sintaxis de `cmd.exe` de Windows — en Linux/macOS (bash/zsh) no funcionan tal cual; en su lugar exporta `NG_APP_ENV` antes del comando, por ejemplo `NG_APP_ENV=dev npx ng serve`.

## Scripts disponibles

| Script | Qué hace |
|---|---|
| `npm start` | `ng serve`, configuración development. |
| `npm run build` | Build de producción. |
| `npm run build:dev` / `:qa` / `:prod` / `:test` | Build con el `.env.*` correspondiente. |
| `npm test` | `ng test` (runner Vitest vía `@angular/build:unit-test`). |
| `npm run watch` | Build en modo watch, configuración development. |

Para correr un archivo o patrón de pruebas específico:

```bash
ng test --include src/app/features/blogs/models/blog.models.spec.ts
ng test --filter "normalizeBlog"
ng test --watch=false
```

## Estructura del proyecto

```
src/app/
├── core/          # AuthStore, guards, interceptors, modelos y servicios transversales
├── shared/
│   ├── ui/        # Librería de componentes propia (botón, card, select, stepper, toast, …)
│   ├── components/# Componentes de layout/negocio compartidos (nav, perfil, diálogos)
│   └── layout/    # Shell del dashboard
└── features/
    ├── auth/      # Login, registro
    ├── blogs/     # Blogs y documentos: editor, lector, plantillas, revisión, versiones
    └── dashboard/ # Layout del panel, listados por categoría, administración de usuarios/roles
```

### Rutas principales

- `/auth` — login/registro, público.
- `/blog/:slug` y `/blog/compartido/:token` — lectura pública de contenido.
- `/dashboard/*` — panel privado: `circulares`, `manuales`, `procedimientos`, `politicas` (cada una con `recientes`/`todos`), `blogs/*` (editor, plantillas, grupos de revisión), `usuarios`, etc.

## Conceptos clave

- **Categorías**: `BLOG`, `CIRCULARES`, `MANUALES`, `PROCEDIMIENTOS`, `POLITICAS` — todas son el mismo tipo de contenido (`Blog`) filtrado por categoría, no features separadas.
- **Flujo de aprobación**: los documentos (todo menos `BLOG`) normalmente requieren un grupo revisor y pasan por versiones con validación antes de publicarse. Las `CIRCULARES` son la excepción: pueden enviarse con grupo revisor (flujo normal) o sin él (se publican de inmediato, como un `BLOG`). El estado real de cada instancia lo da `estadoAprobacion`, no la categoría.
- **Permisos**: centralizados en `BLOG_PERMISSIONS` (`features/blogs/models/blog-permissions.ts`) y `ADMIN_MANAGEMENT_PERMISSIONS` (`core/models/auth.model.ts`), usados por `permissionGuard` en las rutas.
- **Plantillas**: controlan tipografía, colores, tamaños de título, espaciado e índice al publicar un blog/documento (`features/blogs/pages/template-settings-page`).
- **Circulares con PDF**: una circular puede llevar un PDF adjunto que reemplaza al contenido Markdown al leerse, y admite "acuse de enterado" por usuario.

## Documentación relacionada

- [`CLAUDE.md`](./CLAUDE.md) — arquitectura a fondo (bootstrap, interceptores, guards, pipeline de Markdown) para quien vaya a tocar el código.
- [`api_doc.md`](./api_doc.md) — guía de uso de los endpoints del backend.
- [`swagger.json`](./swagger.json) — contrato OpenAPI completo.
