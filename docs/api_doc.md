# Guía de uso de los endpoints

Esta API usa JSON y, salvo las lecturas públicas y las rutas de autenticación
indicadas, requiere un token JWT. En desarrollo, la URL base es
`http://localhost:5227`; Swagger está disponible en `/swagger`.

## Respuestas y autenticación

Las respuestas de la API suelen tener esta estructura:

```json
{
  "success": true,
  "message": "Operación exitosa",
  "data": {},
  "errors": null,
  "pagination": null,
  "timestamp": "2026-11-13T20:00:00Z"
}
```

En las listas paginadas, `pagination` contiene `page`, `pageSize`,
`totalItems`, `totalPages`, `hasNextPage` y `hasPreviousPage`. Para una petición
protegida, envía el token obtenido en el inicio de sesión:

```http
Authorization: Bearer <token>
```

Los permisos se conceden mediante roles. Las rutas que requieren un permiso
devuelven `403 Forbidden` si el usuario autenticado no lo tiene.

## Autenticación: `/api/auth`

| Método y ruta | Acceso | Uso |
|---|---|---|
| `POST /api/auth/register` | Público | Registrar usuario. Recibe `nombreUsuario`, `correo` y `password`; devuelve tokens y perfil. |
| `POST /api/auth/login` | Público | Iniciar sesión con `usernameOrEmail` y `password`. |
| `POST /api/auth/refresh` | Público | Renovar la sesión con `refreshToken`; reemplaza ambos tokens con los de la respuesta. |
| `POST /api/auth/logout` | Público | Revocar el `refreshToken` enviado. |
| `PUT /api/auth/cambiar-password` | Público en la implementación actual | Cambiar una contraseña mediante `userId` y `newPassword`. Ver nota de seguridad. |
| `PUT /api/auth/actualizar-password` | JWT | Cambiar la contraseña propia con `currentPassword` y `newPassword`. |
| `GET /api/auth/perfil` | JWT | Obtener perfil, roles, permisos, área y cargo del usuario autenticado. |
| `GET /api/auth/usuarios` | JWT + `usuarios.editar` | Listar identificadores, nombres y los IDs/nombres de área y cargo. |
| `PATCH /api/auth/usuarios/{id}/area-cargo` | JWT + `usuarios.editar` | Asignar o limpiar el área y cargo usando IDs. |
| `GET /api/auth/hash/{password}` | Público; utilidad temporal | Generar un hash BCrypt. No usar en producción: la contraseña viaja en la URL. |

Ejemplos:

```http
### Registrar
POST http://localhost:5227/api/auth/register
Content-Type: application/json

{
  "nombreUsuario": "ana",
  "correo": "ana@ejemplo.com",
  "password": "Cambiar-esta-clave"
}

### Iniciar sesión
POST http://localhost:5227/api/auth/login
Content-Type: application/json

{
  "usernameOrEmail": "ana",
  "password": "Cambiar-esta-clave"
}

### Renovar sesión
POST http://localhost:5227/api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "<refreshToken-anterior>"
}

### Cerrar sesión
POST http://localhost:5227/api/auth/logout
Content-Type: application/json

{
  "refreshToken": "<refreshToken>"
}
```

El inicio de sesión devuelve `data.token`, `data.refreshToken` y `data.profile`.
Usa `data.token` como Bearer token en las llamadas protegidas. El registro crea
usuarios sin permisos; un administrador debe asignarles roles.

`PUT /api/auth/cambiar-password` actualmente no exige JWT y recibe el
`userId` en el cuerpo. No debe exponerse a usuarios finales sin añadir
autorización adecuada. Para un usuario que cambia su propia contraseña, usa
`PUT /api/auth/actualizar-password`.

```http
### Cambiar una contraseña por UserId (ruta actual sin autorización)
PUT http://localhost:5227/api/auth/cambiar-password
Content-Type: application/json

{
  "userId": "12",
  "newPassword": "Nueva-clave-segura"
}

### Cambiar la contraseña propia
PUT http://localhost:5227/api/auth/actualizar-password
Authorization: Bearer <token>
Content-Type: application/json

{
  "currentPassword": "Clave-anterior",
  "newPassword": "Nueva-clave-segura"
}
```

Ejemplos protegidos:

```http
### Consultar el propio perfil
GET http://localhost:5227/api/auth/perfil
Authorization: Bearer <token>

### Listar usuarios y su área/cargo
GET http://localhost:5227/api/auth/usuarios
Authorization: Bearer <token-con-usuarios.editar>

### Actualizar área y cargo
PATCH http://localhost:5227/api/auth/usuarios/12/area-cargo
Authorization: Bearer <token-con-usuarios.editar>
Content-Type: application/json

{
  "areaId": 2,
  "cargoId": 8
}
```

Envía ambos IDs como `null` para limpiar la asignación. Si se indica un cargo,
también debe indicarse su área y ambos IDs deben estar activos y relacionados.

## Administración de áreas, usuarios, roles y permisos

Todas estas rutas requieren JWT. Los cambios se autorizan con permisos
heredados de roles:

| Método y ruta | Permiso | Uso |
|---|---|---|
| `GET /api/areas` | JWT | Listar áreas activas. |
| `GET /api/areas/{id}` | JWT | Consultar un área, incluso si está inactiva. |
| `POST /api/areas` | `areas.editar` | Crear área. |
| `PUT /api/areas/{id}` | `areas.editar` | Renombrar, editar y activar/desactivar área. |
| `DELETE /api/areas/{id}` | `areas.editar` | Desactivar área sin borrar referencias. |
| `GET /api/areas/{areaId}/cargos` | JWT | Listar cargos activos de un área activa. |
| `GET /api/areas/{areaId}/cargos/{cargoId}` | JWT | Consultar un cargo. |
| `POST /api/areas/{areaId}/cargos` | `areas.editar` | Crear cargo dentro del área. |
| `PUT /api/areas/{areaId}/cargos/{cargoId}` | `areas.editar` | Editar y activar/desactivar cargo. |
| `DELETE /api/areas/{areaId}/cargos/{cargoId}` | `areas.editar` | Desactivar cargo sin borrar referencias. |
| `GET /api/usuarios` | `usuarios.editar` | Listar usuarios, área/cargo, roles y permisos heredados. |
| `GET /api/usuarios/{id}` | `usuarios.editar` | Consultar usuario. |
| `POST /api/usuarios` | `usuarios.editar` | Crear usuario con contraseña y asignación opcional. |
| `PUT /api/usuarios/{id}` | `usuarios.editar` | Editar usuario, estado y área/cargo. |
| `DELETE /api/usuarios/{id}` | `usuarios.editar` | Desactivar usuario; no elimina el registro. |
| `PUT /api/usuarios/{id}/password` | `usuarios.editar` | Restablecer contraseña administrativa. |
| `GET /api/usuarios/{id}/roles` | `usuarios.roles.editar` | Consultar roles asignados al usuario. |
| `POST /api/usuarios/{id}/roles/{roleId}` | `usuarios.roles.editar` | Asignar un rol activo. |
| `DELETE /api/usuarios/{id}/roles/{roleId}` | `usuarios.roles.editar` | Quitar la asignación de rol. |
| `GET /api/roles` y `GET /api/roles/{id}` | `roles.editar` o `usuarios.roles.editar` | Consultar roles. |
| `POST /api/roles` | `roles.editar` | Crear rol. |
| `PUT /api/roles/{id}` | `roles.editar` | Editar o activar/desactivar rol. |
| `DELETE /api/roles/{id}` | `roles.editar` | Desactivar rol sin borrar sus asignaciones. |
| `GET /api/permisos` | `roles.editar` | Listar permisos disponibles para asignar. |
| `GET /api/roles/{id}/permisos` | `roles.editar` | Consultar permisos de un rol. |
| `POST /api/roles/{id}/permisos/{permissionId}` | `roles.editar` | Asignar permiso a rol. |
| `DELETE /api/roles/{id}/permisos/{permissionId}` | `roles.editar` | Quitar permiso de rol. |

Las áreas y cargos se relacionan por IDs. Para un usuario, `cargoId` debe
pertenecer al `areaId`; ambos pueden ser `null` para quitar su asignación. La
desactivación es lógica para preservar documentos y registros históricos. Los
permisos de un usuario se calculan desde sus roles activos.

Ejemplos de las operaciones principales:

```http
### Crear área (areas.editar)
POST http://localhost:5227/api/areas
Authorization: Bearer <token>
Content-Type: application/json

{
  "nombre": "Operaciones",
  "descripcion": "Área de operaciones"
}

### Crear cargo dentro del área 2 (areas.editar)
POST http://localhost:5227/api/areas/2/cargos
Authorization: Bearer <token>
Content-Type: application/json

{
  "nombre": "Analista",
  "descripcion": null
}

### Crear usuario (usuarios.editar)
POST http://localhost:5227/api/usuarios
Authorization: Bearer <token>
Content-Type: application/json

{
  "nombreUsuario": "ana",
  "correo": "ana@ejemplo.com",
  "password": "Cambiar-esta-clave",
  "areaId": 2,
  "cargoId": 8
}

### Asignar rol 3 al usuario 12 (usuarios.roles.editar)
POST http://localhost:5227/api/usuarios/12/roles/3
Authorization: Bearer <token>

### Asignar permiso 5 al rol 3 (roles.editar)
POST http://localhost:5227/api/roles/3/permisos/5
Authorization: Bearer <token>
```

Consulta primero `GET /api/areas` y `GET /api/areas/{areaId}/cargos` para
obtener IDs válidos, `GET /api/permisos` para elegir un permiso y
`GET /api/roles` para seleccionar un rol.

## Blogs y documentos: `/api/blogs`

Las categorías válidas al crear contenido son `BLOG`, `CIRCULARES`, `MANUALES`,
`PROCEDIMIENTOS` y `POLITICAS`. La categoría no se cambia al editar. Las
solicitudes de creación y edición usan el formato Markdown de blogs.

| Método y ruta | Acceso | Uso |
|---|---|---|
| `POST /api/blogs` | JWT + `blogs.crear` | Crear blog o documento. |
| `GET /api/blogs` | JWT + `blogs.ver-todos` | Listar contenido con filtros y paginación. |
| `GET /api/blogs/disponibles` | JWT | Listar documentos publicados y validados visibles para el usuario según su audiencia. |
| `GET /api/blogs/pendientes-validacion` | JWT + `documentos.aprobar` o revisor asignado | Consultar documentos con versiones pendientes que el usuario puede revisar. |
| `GET /api/blogs/pendientes-validacion/versiones` | JWT | Listar versiones pendientes con `blogId`, ID de versión y estado individual de cada revisor. |
| `GET /api/blogs/mis-blogs` | JWT + `blogs.crear` o `blogs.ver-todos` | Listar contenido propio. |
| `GET /api/blogs/{id}` | JWT | Obtener el detalle. El autor y revisores pueden consultar borradores; la lectura publicada también respeta el acceso del documento. |
| `GET /api/blogs/{id}/versiones` | JWT + autor, revisor asignado, `blogs.ver-todos` o `documentos.aprobar` | Consultar el historial, contenido, grupo y validaciones individuales. |
| `GET /api/blogs/{id}/versiones/{versionId}` | Mismos permisos del historial | Consultar una versión específica. |
| `POST /api/blogs/{id}/versiones` | JWT + autor o `blogs.editar` | Crear una nueva versión de documento y asignarla a un grupo revisor. |
| `POST /api/blogs/{id}/versiones/{versionId}/validaciones` | JWT + integrante asignado a esa versión | Registrar la validación individual del usuario autenticado. |
| `POST /api/blogs/{id}/versiones/{versionId}/publicar` | JWT + autor o `blogs.publicar` | Publicar una versión después de la validación unánime. |
| `PUT /api/blogs/{id}` | JWT + autor o `blogs.editar` | En blogs, actualizar contenido. En documentos, crear una versión pendiente; el contenido publicado no cambia hasta publicar la versión aprobada. |
| `DELETE /api/blogs/{id}` | JWT + autor o `blogs.eliminar` | Eliminar lógicamente el contenido. |
| `PATCH /api/blogs/{id}/estado` | JWT + autor o `blogs.editar`/`blogs.publicar` según el estado | Cambiar estado de blogs; para documentos, publicar mediante la ruta de publicar versión. |
| `POST /api/blogs/{id}/validaciones` | JWT + `documentos.aprobar` y revisor asignado | Ruta compatible que valida la versión documental pendiente más reciente. |
| `PATCH /api/blogs/{id}/visibilidad` | JWT + autor o `blogs.compartir` | Cambiar a `PRIVADO`, `INVITADOS` o `PUBLICO`. |
| `POST /api/blogs/media` | JWT + `blogs.crear` o `blogs.editar` | Subir una imagen o video como `multipart/form-data`, campo `file`. |
| `GET /api/blogs/leer/{slug}` | Público, sujeto a las reglas de acceso | Leer un contenido publicado mediante su slug. Los documentos dirigidos a áreas/cargos requieren usuario autenticado y coincidencia con al menos un destino. |
| `GET /api/blogs/compartido/{token}?codigo=...` | Público, limitado a 20 solicitudes por IP/minuto | Leer mediante enlace compartido; `codigo` se envía si el enlace está protegido. |
| `GET /api/blogs/{id}/vistas` | JWT + autor o `blogs.ver-todos` | Conteo de vistas: total, anónimas y desglose por usuario (veces, primera y última vista). |
| `GET /api/blogs/{id}/enlaces` | JWT + autor o `blogs.compartir` | Listar enlaces activos del contenido. |
| `POST /api/blogs/{id}/enlaces` | JWT + autor o `blogs.compartir` | Crear enlace de lectura, opcionalmente con vencimiento, máximo de usos y código. |
| `DELETE /api/blogs/{id}/enlaces/{linkId}` | JWT + autor o `blogs.compartir` | Revocar un enlace. |
| `GET /api/blogs/{id}/invitaciones` | JWT + autor o `blogs.compartir` | Listar invitaciones del contenido. |
| `POST /api/blogs/{id}/invitaciones` | JWT + autor o `blogs.compartir` | Invitar a un usuario o correo; se debe indicar exactamente uno. |
| `DELETE /api/blogs/{id}/invitaciones/{invitationId}` | JWT + autor o `blogs.compartir` | Revocar una invitación. |
| `GET /api/blogs/plantillas` | JWT + `blogs.editar` | Listar plantillas de estilo visual disponibles. |
| `GET /api/blogs/plantillas/{id}` | JWT + `blogs.editar` | Consultar una plantilla. |
| `POST /api/blogs/plantillas` | JWT + `blogs.editar` | Crear una plantilla. |
| `PUT /api/blogs/plantillas/{id}` | JWT + `blogs.editar` | Reemplazar una plantilla completa (incluye renombrar). |
| `DELETE /api/blogs/plantillas/{id}` | JWT + `blogs.editar` | Eliminar una plantilla. Los blogs que la usaban quedan con `plantillaId = null`. |

### Grupos de revisión: `/api/documentos/grupos-revision`

La administración requiere `documentos.grupos.editar`. La consulta de grupos
también está disponible para usuarios con `documentos.aprobar`. Cada versión
copia su lista de revisores al crearse: modificar posteriormente el grupo no
cambia quién debe validar una versión que ya está pendiente.

| Método y ruta | Acceso | Uso |
|---|---|---|
| `GET /api/documentos/grupos-revision` | JWT + `documentos.grupos.editar` o `documentos.aprobar` | Listar grupos y miembros; los administradores también ven grupos inactivos. |
| `GET /api/documentos/grupos-revision/{groupId}` | Mismo permiso de consulta | Obtener un grupo y sus usuarios; un revisor solo puede consultar grupos activos. |
| `POST /api/documentos/grupos-revision` | JWT + `documentos.grupos.editar` | Crear grupo con `{ "nombre": "Comité documental" }`. |
| `PUT /api/documentos/grupos-revision/{groupId}` | JWT + `documentos.grupos.editar` | Renombrar y activar/desactivar un grupo. Cuerpo: `{ "nombre": "Comité documental", "activo": true }`. |
| `POST /api/documentos/grupos-revision/{groupId}/usuarios/{userId}` | JWT + `documentos.grupos.editar` | Agregar un usuario activo al grupo. Repite la llamada para cada usuario. |
| `DELETE /api/documentos/grupos-revision/{groupId}/usuarios/{userId}` | JWT + `documentos.grupos.editar` | Quitar al usuario; versiones existentes conservan sus revisores. |

Ejemplo de administración: crea el grupo, agrega a cada usuario activo usando
su ID (`GET /api/usuarios` requiere `usuarios.editar`) y consulta el grupo para
confirmar sus miembros. Un grupo debe tener al menos un usuario antes de
asignarlo a una versión.

### Crear un blog o documento

Campos: `titulo` (máximo 250 caracteres), `descripcion` (500), `contenidoMd`
(máximo 1 MB), `portadaUrl`, `etiquetas` y `mediaIds`. La categoría opcional
por omisión es `BLOG`. Los documentos que no sean blogs quedan pendientes de
validación. Al crear un documento se debe incluir `grupoRevisionId` y
`apartadosAfectados`; la versión inicial guarda el contenido y se asigna a
todos los usuarios activos del grupo. `CIRCULARES`, `MANUALES`, `PROCEDIMIENTOS` y `POLITICAS` aceptan
las listas `areaDestinoIds` y `cargoDestinoIds`. Cada ID debe corresponder a un
área o cargo activo. Si se envía cualquier destino, el documento se entrega a
usuarios que coincidan con **al menos uno** de los destinos. No es necesario
enviar el área padre junto con un cargo. Los campos antiguos `areaDestinoId` y
`cargoDestinoId` siguen aceptándose para clientes existentes y equivalen a una
lista de un elemento; las respuestas incluyen los destinos completos en
`areasDestino` y `cargosDestino`, además de los campos antiguos con el primer
destino.

Los campos `codigo`, `tipoProceso`, `macroproceso` y `subproceso` son
metadatos opcionales de clasificación (pensados para CIRCULARES, MANUALES,
PROCEDIMIENTOS y POLITICAS); se omiten o envían `null` si no aplican y no son
obligatorios para crear un blog o documento.

`plantillaId` es opcional y asocia el blog/documento a una plantilla de estilo
visual (ver "Plantillas de documento" más abajo). Debe ser el `id` de una
plantilla existente o `null`; si no existe, la API responde `400`.

```http
POST http://localhost:5227/api/blogs
Authorization: Bearer <token-con-blogs.crear>
Content-Type: application/json

{
  "titulo": "Procedimiento de respaldo documental",
  "descripcion": "Instrucciones para resguardar expedientes.",
  "contenidoMd": "# Objetivo\nDescribir el procedimiento.",
  "portadaUrl": null,
  "etiquetas": ["respaldo"],
  "categoria": "PROCEDIMIENTOS",
  "codigo": "PRO-001",
  "tipoProceso": "Operativo",
  "macroproceso": "Gestión documental",
  "subproceso": "Respaldo de expedientes",
  "plantillaId": "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4",
  "grupoRevisionId": 4,
  "apartadosAfectados": ["Objetivo", "Responsabilidades"],
  "areaDestinoIds": [2, 3],
  "cargoDestinoIds": [8, 9],
  "mediaIds": []
}
```

Las áreas y cargos se combinan con lógica **OR**. En el ejemplo, el documento
queda disponible para usuarios de las áreas 2 o 3, o que tengan los cargos 8 o
9. Envía ambas listas vacías u omítelas para no restringir por audiencia.

### Listas y filtros

`GET /api/blogs`, `/api/blogs/mis-blogs`, `/api/blogs/disponibles` y
`GET /api/blogs/pendientes-validacion` aceptan `page` (por omisión 1),
`pageSize` (por omisión 20, máximo 100), `search` y `categoria`. La lista
general también admite `estado` y `etiqueta`. La búsqueda se aplica al título;
la etiqueta puede ser su nombre o slug.

```http
GET http://localhost:5227/api/blogs/disponibles?categoria=PROCEDIMIENTOS&page=1&pageSize=20
Authorization: Bearer <token>
```

### Revisar y publicar una versión documental

Consulta `GET /api/blogs/pendientes-validacion/versiones` para obtener los IDs
exactos del documento y su versión, además del estado de cada revisor. Cada
integrante asignado valida por separado. La versión solo cambia a
`VALIDADO` cuando todos los revisores la aprobaron; después el autor o un
usuario con `blogs.publicar` la publica. Mientras hay cambios pendientes, los
lectores siguen viendo el contenido de la última versión publicada.

```http
GET http://localhost:5227/api/blogs/pendientes-validacion/versiones?page=1&pageSize=20
Authorization: Bearer <token-del-revisor-o-documentos.aprobar>

POST http://localhost:5227/api/blogs/42/versiones/81/validaciones
Authorization: Bearer <token-del-revisor-asignado>

POST http://localhost:5227/api/blogs/42/versiones/81/publicar
Authorization: Bearer <token-del-autor-o-blogs.publicar>
```

`GET /api/blogs/disponibles` incluye un documento dirigido si el usuario
pertenece a cualquiera de las áreas seleccionadas o tiene cualquiera de los
cargos seleccionados. Sin destinos, los manuales y procedimientos siguen
disponibles para usuarios activos autenticados; circulares y políticas
conservan sus reglas de visibilidad (`PUBLICO` o invitación aceptada).

### Editar y cambiar estado/visibilidad

El cuerpo de `PUT /api/blogs/{id}` para un documento también requiere
`grupoRevisionId` y `apartadosAfectados`. Esta operación conserva intacta la
versión publicada y crea una revisión nueva. `POST /api/blogs/{id}/versiones`
acepta el mismo contenido para crear explícitamente una versión. El historial
incluye número, estado, contenido, etiquetas, medios, apartados, grupo,
responsable, fecha y validaciones individuales.

```http
PUT http://localhost:5227/api/blogs/42
Authorization: Bearer <token-del-autor-o-blogs.editar>
Content-Type: application/json

{
  "titulo": "Procedimiento actualizado",
  "descripcion": null,
  "contenidoMd": "# Versión nueva",
  "portadaUrl": null,
  "etiquetas": ["respaldo"],
  "codigo": "PRO-001",
  "tipoProceso": "Operativo",
  "macroproceso": "Gestión documental",
  "subproceso": "Respaldo de expedientes",
  "plantillaId": "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4",
  "mediaIds": []
}

PATCH http://localhost:5227/api/blogs/42/visibilidad
Authorization: Bearer <token-del-autor-o-blogs.compartir>
Content-Type: application/json

{
  "visibilidad": "INVITADOS"
}

DELETE http://localhost:5227/api/blogs/42
Authorization: Bearer <token-del-autor-o-blogs.eliminar>
```

### Medios y lectura

La subida usa `multipart/form-data` y el campo se llama `file`. Se admiten
imágenes y videos validados por extensión, MIME y firma; el límite es 10 MB para
imágenes y 200 MB para videos. La respuesta incluye el ID que se agrega a
`mediaIds` al crear o editar.

```http
POST http://localhost:5227/api/blogs/media
Authorization: Bearer <token-con-permiso-de-creación-o-edición>
Content-Type: multipart/form-data; boundary=----Boundary

------Boundary
Content-Disposition: form-data; name="file"; filename="portada.png"
Content-Type: image/png

<contenido binario del archivo>
------Boundary--

GET http://localhost:5227/api/blogs/leer/procedimiento-de-respaldo-documental

GET http://localhost:5227/api/blogs/compartido/<token>?codigo=<codigo-si-aplica>
```

Los medios asociados también se sirven bajo `/uploads/blog-media/`.
`GET /api/blogs/{id}` incluye el historial de validaciones (`usuarioId` y
`validadoEn`) cuando se consulta el detalle autorizado.

### Conteo de vistas

Cada lectura exitosa por `leer/{slug}` o `compartido/{token}` queda registrada
en `BlogAccesosLog`. `GET /api/blogs/{id}/vistas` resume ese registro: total
de vistas, cuántas fueron anónimas (sin sesión) y, por cada usuario
identificado, cuántas veces vio el contenido y sus fechas de primera y última
vista. Aplica a cualquier categoría (blog o documento).

```http
GET http://localhost:5227/api/blogs/42/vistas
Authorization: Bearer <token-del-autor-o-blogs.ver-todos>
```

```json
{
  "blogId": 42,
  "totalVistas": 15,
  "vistasAnonimas": 3,
  "vistas": [
    { "usuarioId": 7, "veces": 9, "primeraVez": "2026-11-01T10:00:00Z", "ultimaVez": "2026-11-15T09:30:00Z" },
    { "usuarioId": 12, "veces": 3, "primeraVez": "2026-11-05T12:00:00Z", "ultimaVez": "2026-11-10T08:00:00Z" }
  ]
}
```

### Plantillas de documento: `/api/blogs/plantillas`

Una plantilla define el estilo visual con el que se renderiza un blog o
documento (tamaño de títulos, colores claro/oscuro, tipografía, espaciado,
índice, y visibilidad/estilo del encabezado y del bloque "Estado del
documento"). Son independientes del contenido: un blog solo guarda el
`plantillaId` de la plantilla que usa (ver "Crear un blog o documento"
arriba); borrar una plantilla deja ese campo en `null` en los blogs que la
usaban, no los borra. Requiere `blogs.editar`. `POST` y `PUT` reciben el mismo
cuerpo completo; `PUT` también se usa para renombrar.

```http
POST http://localhost:5227/api/blogs/plantillas
Authorization: Bearer <token-con-blogs.editar>
Content-Type: application/json

{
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
    "encabezados": "#1b1b1f",
    "enlaces": "#4f46e5",
    "acento": "#4f46e5",
    "primario": "#4f46e5"
  },
  "coloresOscuro": {
    "texto": "#e4e2e6",
    "encabezados": "#ffffff",
    "enlaces": "#b4c5ff",
    "acento": "#b4c5ff",
    "primario": "#b4c5ff"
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
  "estadoStyle": "tarjeta"
}
```

La respuesta agrega `id` (string generado por el backend, p. ej. un GUID sin
guiones), `creadoEn` y `actualizadoEn`. `tocPosition` acepta `lateral` o
`superior`; `headerStyle` acepta `tarjeta`, `minimo`, `insignias`, `banner` o
`centrado`; `estadoStyle` acepta `tarjeta`, `compacta`, `apilada`, `minimo` o
`banner`. Los campos de `fuentes` son cualquier string de `font-family` CSS,
sin validación de lista.

```http
GET http://localhost:5227/api/blogs/plantillas
Authorization: Bearer <token-con-blogs.editar>

DELETE http://localhost:5227/api/blogs/plantillas/a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4
Authorization: Bearer <token-con-blogs.editar>
```

### Enlaces compartidos e invitaciones

El cuerpo para crear un enlace acepta `expiraEn` (fecha futura opcional),
`maxUsos` (entero positivo opcional) y `codigo` (opcional). Si se devuelve un
código, guárdalo: solo se muestra al crear el enlace.

```http
POST http://localhost:5227/api/blogs/42/enlaces
Authorization: Bearer <token-del-autor-o-blogs.compartir>
Content-Type: application/json

{
  "expiraEn": "2026-12-01T00:00:00Z",
  "maxUsos": 10,
  "codigo": "Acceso-privado-2026"
}

GET http://localhost:5227/api/blogs/42/enlaces
Authorization: Bearer <token-del-autor-o-blogs.compartir>

DELETE http://localhost:5227/api/blogs/42/enlaces/7
Authorization: Bearer <token-del-autor-o-blogs.compartir>
```

Para una invitación, envía exactamente uno de `usuarioId` o `email`.
`expiraEn` es opcional, pero si se envía debe ser una fecha futura. El envío
de correo usa actualmente un stub; la respuesta contiene el token de invitación.

```http
POST http://localhost:5227/api/blogs/42/invitaciones
Authorization: Bearer <token-del-autor-o-blogs.compartir>
Content-Type: application/json

{
  "usuarioId": 12,
  "email": null,
  "expiraEn": null
}

GET http://localhost:5227/api/blogs/42/invitaciones
Authorization: Bearer <token-del-autor-o-blogs.compartir>

DELETE http://localhost:5227/api/blogs/42/invitaciones/9
Authorization: Bearer <token-del-autor-o-blogs.compartir>

POST http://localhost:5227/api/invitaciones/<token>/aceptar
Authorization: Bearer <token-del-usuario-invitado>
```

La aceptación requiere iniciar sesión con el usuario/correo destinatario de la
invitación. Una invitación inválida, vencida o de otro usuario devuelve `404`.

## Etiquetas: `/api/etiquetas`

| Método y ruta | Acceso | Uso |
|---|---|---|
| `GET /api/etiquetas` | JWT + `blogs.crear` o `blogs.ver-todos` | Listar etiquetas disponibles. |
| `POST /api/etiquetas` | JWT + `blogs.crear` | Crear o recuperar una etiqueta por nombre. |

```http
GET http://localhost:5227/api/etiquetas
Authorization: Bearer <token>

POST http://localhost:5227/api/etiquetas
Authorization: Bearer <token-con-blogs.crear>
Content-Type: application/json

{
  "nombre": "respaldo"
}
```

El nombre es obligatorio y admite hasta 60 caracteres. Las etiquetas existentes
se reutilizan al crear contenido.

## Salud del servicio

| Método y ruta | Acceso | Uso |
|---|---|---|
| `GET /health` | Público | Comprobar la salud de la API y su conexión con SQL Server. |

```http
GET http://localhost:5227/health
```
