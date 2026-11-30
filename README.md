# Sunset Diary API — Despliegue Easypanel

Backend independiente de la aplicación Flutter. API REST Node.js/Express conectada a PostgreSQL.

## 1. Estructura

```
Dockerfile
.dockerignore
.gitignore
.env.example
package.json
server.js
src/db.js
database/schema.sql
database/consultas_verificacion.sql
compose.yaml
```

## 2. Crear PostgreSQL en Easypanel

1. Crear un **Project** para Sunset Diary.
2. Agregar **New Service → Postgres**. Elegir un nombre y la base `sunset_diary` (o recordar el nombre asignado por Easypanel).
3. Abrir **Credentials** del servicio PostgreSQL y copiar su **Internal Connection URL**. Mantener el servicio privado, sin exponer `5432` a internet.
4. Entrar en **Shell → psql** del servicio PostgreSQL o usar su herramienta SQL opcional (PgWeb o DbGate), conectándose a la base correcta. Ejecutar `database/schema.sql` una sola vez para crear la tabla. El archivo **no** contiene los recuerdos locales existentes, solamente estructura.

## 3. Publicar backend desde GitHub

1. Crear un nuevo repositorio GitHub **solo para esta carpeta**. Su contenido debe tener `Dockerfile` en la raíz, no dentro de otra subcarpeta.
2. En el mismo proyecto Easypanel, agregar **New Service → App**. Seleccionar origen **GitHub** y el repositorio del backend.
3. Elegir build **Dockerfile**, con ruta `Dockerfile`, y puerto del contenedor **3000**.
4. En **Environment** configurar:

```
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://<usuario>:<contraseña>@<host_interno>:5432/<base>
PGSSLMODE=disable
```

Copiar la URL **real** desde Credentials de Easypanel; los valores anteriores son placeholders. Si el servicio Postgres entrega una URL con parámetros SSL, usar su URL oficial. No copiar credenciales al repositorio.

5. Desplegar y revisar **Logs**. Después configurar **Domains** para HTTPS con destino HTTP puerto **3000**.
6. Validar públicamente:

```
https://TU-DOMINIO/api/health
https://TU-DOMINIO/api/db-check
https://TU-DOMINIO/api/sunsets
```

`/api/health` indica que el proceso Express responde; `/api/db-check` comprueba la conexión PostgreSQL. Si health responde y db-check falla, revisar variables y esquema.

## 4. Endpoints

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/health` | Estado del servidor |
| GET | `/api/db-check` | Verificación de conexión PostgreSQL |
| GET | `/api/sunsets` | Lista de recuerdos |
| GET | `/api/sunsets/:id` | Un recuerdo |
| POST | `/api/sunsets` | Crear recuerdo |
| PUT | `/api/sunsets/:id` | Editar recuerdo (parcial o completo) |
| DELETE | `/api/sunsets/:id` | Eliminar recuerdo |

POST/PUT usan JSON. Campos: `title`, `place`, `description`, `date`, `latitude`, `longitude`, `favorite`, `rating`. Las fotografías siguen siendo **locales**; la API guarda metadatos, no archivos de imagen.

Ejemplo de POST:

```json
{
  "title": "Prueba desde Easypanel",
  "place": "Mérida",
  "description": "Registro temporal de prueba",
  "date": "2026-11-30T18:30:00",
  "latitude": 21.0,
  "longitude": -89.6,
  "favorite": false,
  "rating": 4
}
```

Respuesta GET de lista: `{ "success": true, "data": [ ... ] }`.

## 5. Enlazar Flutter desde cualquier Wi-Fi

Cuando esté desplegado, iniciar Flutter con:

```bash
flutter run -d <ID_DISPOSITIVO> --dart-define=API_BASE_URL=https://TU-DOMINIO
```

La URL es solo la **base** (sin `/api/sunsets` al final). Si la app ya está instalada, volver a compilarla con `--dart-define` apuntando al servidor. No se requiere que el iPhone comparta Wi-Fi con el Mac; sí necesita acceso a internet.

## 6. Seguridad

- Esta API respeta el contrato inicial de Flutter y, **sin `API_KEY`**, permite leer/modificar/borrar datos a cualquiera que conozca la URL. Es apta solo para una demostración temporal con datos ficticios. **No es un backend seguro para usuarios reales.**
- Opcionalmente definir `API_KEY` en Easypanel. Esto protegerá `/api/*` excepto `/api/health`, pero **la app Flutter actual necesitará enviar el encabezado `X-API-Key`** en cada solicitud. Una clave dentro de una app móvil no es autenticación fuerte; para producción se requiere autenticación de usuarios y autorización.
- No publicar `.env`, contraseñas, dumps de recuerdos ni `DATABASE_URL`.
- No exponer PostgreSQL en un puerto público. Preferir credenciales internas y HTTPS para el dominio de la API.
- Configurar backups de PostgreSQL antes de guardar datos que importe conservar.

## 7. Ejecución local (opcional)

Sin Docker, crear `.env` de forma local con las variables reales e instalar:

```
npm install
npm start
```

Con Docker Compose y una contraseña definida **solo en el entorno local**:

```
POSTGRES_PASSWORD=clave-local-de-prueba docker compose up --build
```

La base local Docker será independiente de PostgreSQL Homebrew. El script en `docker-entrypoint-initdb.d` se aplica al crear el volumen por primera vez, no en cada inicio.

## 8. Migración de registros antiguos (opcional)

La nueva base PostgreSQL de Easypanel empieza vacía. El script `schema.sql` **no copia** los cinco registros que tienes en tu Mac. Si deseas migrarlos, usar exportación/importación SQL con una conexión segura, o crear registros de prueba desde Flutter una vez publicada la API. No mezclar credenciales de PostgreSQL local con las de Easypanel.
