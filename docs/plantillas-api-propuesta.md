# Propuesta de endpoints: plantillas de documento

El front ya tiene construida la página `/dashboard/blogs/plantillas`
(`src/app/features/blogs/pages/template-settings-page/`) para crear, editar,
renombrar y eliminar plantillas de estilo visual para blogs/documentos
(tamaño de títulos, colores claro/oscuro, tipografía, espaciado, índice,
visibilidad y estilo del encabezado, visibilidad y estilo del bloque "Estado
del documento"). Hoy esto corre contra un **servicio simulado**
(`src/app/features/blogs/services/blog-templates.api.ts`) que guarda todo en
`localStorage` del navegador, con la misma forma de respuesta
(`ApiResponse<T>`) que ya usa el resto de la API. Este documento describe qué
debe guardar y exponer el backend real para que el front solo tenga que
cambiar el cuerpo de ese servicio por llamadas `HttpClient`, sin tocar nada
más (componentes, modelos, página).

No existe hoy ninguna asociación entre una plantilla y un blog/documento real
— es una pantalla de diseño independiente. Si más adelante se quiere que un
blog use una plantilla al leerlo/editarlo, hace falta además un campo
`plantillaId` en `Blog` y lógica para aplicarla; **eso no está cubierto aquí**.

## Modelo: `PlantillaDocumento`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | string | Generado por el backend al crear. En el mock es `tpl_<timestamp36>_<random6>`; el backend puede usar su propio esquema (GUID, autoincrement, etc.) mientras sea un string estable. |
| `nombre` | string | Requerido, no vacío. Único *sugerido* pero no forzado hoy en el front. |
| `mostrarIndice` | boolean | Si se muestra el índice ("En este artículo") del contenido. |
| `tocPosition` | `"lateral"` \| `"superior"` | Posición del índice cuando `mostrarIndice` es `true`. |
| `fuentes.titulo` | string | Valor CSS `font-family` (p. ej. `"Stack Sans Headline", sans-serif"`). Ver nota de fuentes abajo. |
| `fuentes.subtitulo` | string | Ídem, para h2–h6. |
| `fuentes.contenido` | string | Ídem, para párrafos y el resto del cuerpo. |
| `paragraphFontSize` | number | rem. Rango usado en el UI: 0.8–1.4, paso 0.05. |
| `headings.h1`…`headings.h6` | number | rem, uno por nivel de encabezado. Rango UI: 0.75–4, paso 0.05. |
| `coloresClaro.texto` | string (hex) | Color de texto en modo claro. |
| `coloresClaro.enlaces` | string (hex) | Color de enlaces en modo claro. |
| `coloresClaro.acento` | string (hex) | Color de citas (`blockquote`) y viñetas de listas, modo claro. |
| `coloresClaro.primario` | string (hex) | Color de fondo de las variantes "Banner destacado", modo claro. |
| `coloresOscuro.*` | igual que `coloresClaro.*` | Mismos 4 campos, para modo oscuro. El front elige cuál set aplicar según el tema activo. |
| `coloresEncabezadosClaro.h1`…`coloresEncabezadosClaro.h6` | string (hex) | Color de cada nivel de título (h1–h6) en modo claro, **uno por nivel** (ya no hay un único color "encabezados"). |
| `coloresEncabezadosOscuro.h1`…`coloresEncabezadosOscuro.h6` | string (hex) | Igual que `coloresEncabezadosClaro.*`, para modo oscuro. |
| `espaciado.interlineado` | number | `line-height` unitless. Rango UI: 1.2–2.4, paso 0.05. |
| `espaciado.espacioParrafo` | number | em, margen inferior de cada párrafo. Rango UI: 0–3, paso 0.1. |
| `espaciado.anchoContenido` | number | rem, `max-width` del contenido. Rango UI: 30–80, paso 1. |
| `encabezado.titulo` | boolean | Mostrar el título del documento en el encabezado. |
| `encabezado.descripcion` | boolean | Mostrar la descripción. |
| `encabezado.codigo` | boolean | Mostrar el código del documento (p. ej. `PRO-001`). |
| `encabezado.tipoProceso` | boolean | Mostrar tipo de proceso. |
| `encabezado.macroproceso` | boolean | Mostrar macroproceso. |
| `encabezado.subproceso` | boolean | Mostrar subproceso. |
| `encabezado.estado` | boolean | Mostrar el bloque "Estado del documento" (aprobación, versión, grupo revisor) por separado del encabezado. |
| `headerStyle` | `"tarjeta"` \| `"minimo"` \| `"insignias"` \| `"banner"` \| `"centrado"` | Estilo visual del bloque de encabezado (título/descripción/código/tipo de proceso/macroproceso/subproceso). |
| `estadoStyle` | `"tarjeta"` \| `"compacta"` \| `"apilada"` \| `"minimo"` \| `"banner"` | Estilo visual del bloque "Estado del documento". Solo aplica si `encabezado.estado` es `true`. |
| `creadoEn` | string (ISO 8601) | Generado por el backend al crear. |
| `actualizadoEn` | string (ISO 8601) | Actualizado por el backend en cada `PUT`/rename. |

### Ejemplo completo

```json
{
  "id": "tpl_m3x1a2b3_c4d5e6",
  "nombre": "Plantilla estándar",
  "mostrarIndice": true,
  "tocPosition": "lateral",
  "fuentes": {
    "titulo": "\"Stack Sans Headline\", sans-serif",
    "subtitulo": "\"Stack Sans Headline\", sans-serif",
    "contenido": "Roboto, sans-serif"
  },
  "paragraphFontSize": 1,
  "headings": { "h1": 2.25, "h2": 1.875, "h3": 1.5, "h4": 1.25, "h5": 1.125, "h6": 1 },
  "coloresClaro": {
    "texto": "#1b1b1f",
    "enlaces": "#4f46e5",
    "acento": "#4f46e5",
    "primario": "#4f46e5"
  },
  "coloresOscuro": {
    "texto": "#e4e2e6",
    "enlaces": "#b4c5ff",
    "acento": "#b4c5ff",
    "primario": "#b4c5ff"
  },
  "coloresEncabezadosClaro": {
    "h1": "#1b1b1f",
    "h2": "#1b1b1f",
    "h3": "#1b1b1f",
    "h4": "#1b1b1f",
    "h5": "#1b1b1f",
    "h6": "#1b1b1f"
  },
  "coloresEncabezadosOscuro": {
    "h1": "#ffffff",
    "h2": "#ffffff",
    "h3": "#ffffff",
    "h4": "#ffffff",
    "h5": "#ffffff",
    "h6": "#ffffff"
  },
  "espaciado": { "interlineado": 1.7, "espacioParrafo": 1, "anchoContenido": 48 },
  "encabezado": {
    "titulo": true,
    "descripcion": true,
    "codigo": true,
    "tipoProceso": true,
    "macroproceso": true,
    "subproceso": true,
    "estado": true
  },
  "headerStyle": "tarjeta",
  "estadoStyle": "tarjeta",
  "creadoEn": "2026-11-16T10:00:00Z",
  "actualizadoEn": "2026-11-16T10:00:00Z"
}
```

### Nota sobre `fuentes.*`

Hoy el selector del front limita estos 3 campos a una lista fija de 5 valores
(fuentes que la propia app ya carga):

```
"Stack Sans Headline", sans-serif
Roboto, sans-serif
Georgia, "Times New Roman", serif
system-ui, sans-serif
"Courier New", monospace
```

El backend **no necesita validar contra esta lista** — basta con guardar el
string tal cual se envía. Si el front agrega más fuentes más adelante, no
requiere cambios de backend.

## Endpoints propuestos

Mismo patrón que el resto de la API: `ApiResponse<T>` (`success`, `message`,
`data`, `errors`, `pagination`, `timestamp`), JWT requerido.

| Método y ruta | Acceso sugerido | Uso |
|---|---|---|
| `GET /api/blogs/plantillas` | JWT + `blogs.editar` | Listar todas las plantillas. |
| `GET /api/blogs/plantillas/{id}` | JWT + `blogs.editar` | Obtener una plantilla. `404` si no existe. |
| `POST /api/blogs/plantillas` | JWT + `blogs.editar` | Crear. Body: el modelo completo sin `id`/`creadoEn`/`actualizadoEn` (igual a `CreateBlogTemplateRequest` abajo). |
| `PUT /api/blogs/plantillas/{id}` | JWT + `blogs.editar` | Reemplazar una plantilla completa (incluye renombrar: el front ya manda `nombre` en el mismo body). `404` si no existe. |
| `DELETE /api/blogs/plantillas/{id}` | JWT + `blogs.editar` | Eliminar. `404` si no existe. |

El permiso `blogs.editar` es el mismo que ya protege la ruta del front
(`/dashboard/blogs/plantillas`, `data.permission: BLOG_PERMISSIONS.edit`);
sugerido por consistencia, a confirmar con el resto del equipo.

**Sobre renombrar:** el servicio simulado también expone un `rename(id, nombre)`
separado, pero es solo una comodidad del mock — internamente hace lo mismo que
`update` con el resto de los campos intactos. **No hace falta un endpoint
aparte**; cuando se conecte al backend real, el front puede llamar al mismo
`PUT /plantillas/{id}` con el nombre nuevo y el resto de los campos sin tocar.

### `CreateBlogTemplateRequest` / body de `POST` y `PUT`

Es el modelo completo de la tabla de arriba, sin `id`, `creadoEn` ni
`actualizadoEn` (el backend los genera/actualiza). `PUT` recibe el mismo
shape para reemplazar todo el registro.

```json
{
  "nombre": "Plantilla estándar",
  "mostrarIndice": true,
  "tocPosition": "lateral",
  "fuentes": { "titulo": "...", "subtitulo": "...", "contenido": "..." },
  "paragraphFontSize": 1,
  "headings": { "h1": 2.25, "h2": 1.875, "h3": 1.5, "h4": 1.25, "h5": 1.125, "h6": 1 },
  "coloresClaro": { "texto": "#1b1b1f", "enlaces": "#4f46e5", "acento": "#4f46e5", "primario": "#4f46e5" },
  "coloresOscuro": { "texto": "#e4e2e6", "enlaces": "#b4c5ff", "acento": "#b4c5ff", "primario": "#b4c5ff" },
  "coloresEncabezadosClaro": { "h1": "#1b1b1f", "h2": "#1b1b1f", "h3": "#1b1b1f", "h4": "#1b1b1f", "h5": "#1b1b1f", "h6": "#1b1b1f" },
  "coloresEncabezadosOscuro": { "h1": "#ffffff", "h2": "#ffffff", "h3": "#ffffff", "h4": "#ffffff", "h5": "#ffffff", "h6": "#ffffff" },
  "espaciado": { "interlineado": 1.7, "espacioParrafo": 1, "anchoContenido": 48 },
  "encabezado": { "titulo": true, "descripcion": true, "codigo": true, "tipoProceso": true, "macroproceso": true, "subproceso": true, "estado": true },
  "headerStyle": "tarjeta",
  "estadoStyle": "tarjeta"
}
```

### Validaciones sugeridas

- `nombre`: requerido, string no vacío (el front ya lo exige en el formulario,
  pero conviene no confiar solo en eso).
- `tocPosition` ∈ `{lateral, superior}`.
- `headerStyle` ∈ `{tarjeta, minimo, insignias, banner, centrado}`.
- `estadoStyle` ∈ `{tarjeta, compacta, apilada, minimo, banner}`.
- Los campos de `headings`, `paragraphFontSize` y `espaciado` son `number`;
  no es necesario forzar los rangos del slider del front en el backend (son
  límites de UI, no reglas de negocio), pero sí rechazar negativos.
- Los colores son strings; aceptar cualquier string es suficiente (el front
  siempre manda un hex de 7 caracteres vía `<input type="color">`, pero no
  hace falta validarlo estrictamente).

## Pendiente de decidir con el equipo

1. **Alcance de las plantillas**: ¿son globales (compartidas por todos los
   usuarios con `blogs.editar`), o por usuario/autor? El mock actual las
   trata como una sola lista compartida por navegador, sin dueño.
2. **Asociación con un blog real**: no existe todavía. Si se decide que un
   blog puede "usar" una plantilla, se necesita un campo adicional (p. ej.
   `Blog.plantillaId`) y el endpoint de blogs tendría que devolverlo.
3. **Permiso exacto**: confirmar si `blogs.editar` es el permiso correcto o si
   amerita uno dedicado (p. ej. `blogs.plantillas.editar`).
