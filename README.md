# BackendClinica

Backend del proyecto Clínica NutriVida (DSY1104 - Full Stack II).
Está hecho con Node.js y Express, usa PostgreSQL en Amazon RDS y corre en una instancia EC2.

Repositorio del frontend: https://github.com/JordanaCharlotte/Clinica.git

Documentación de la API (Swagger): http://54.83.1.218:3000/api-docs

## Cómo ejecutarlo

1. Instalar las dependencias con `npm install`
2. Copiar `.env.example` como `.env` y completar los datos de la base de datos y la clave `JWT_SECRET`
3. Crear las tablas con `psql -f db/schema.sql` (base nueva) o actualizar una base existente con `psql -f db/migracion_eft.sql` y `psql -f db/migracion_fichas.sql`
4. Cargar los datos de prueba con `npm run seed`
5. Iniciar el servidor con `npm start` (en el servidor se deja corriendo con pm2)
6. Abrir la documentación en `http://localhost:3000/api-docs`

## Integrantes

- Jordana Vasquez
- Davis Monsalvez
- Vicente Jaramillo

## Nombre del proyecto

Clínica NutriVida

## Descripción

La clínica permite consultar servicios nutricionales y agendar citas con profesionales. El frontend está desarrollado con React y Vite. En la versión anterior, los datos se manejaban principalmente mediante datos simulados y `localStorage`. En esta etapa se implementa un backend para centralizar la información, autenticar usuarios y conectarse con PostgreSQL.

## Tecnología elegida

Elegimos Node.js y Express porque el frontend de Clínica NutriVida ya está desarrollado en JavaScript. Esto permite mantener el mismo lenguaje en frontend y backend y facilita la migración de los servicios actuales hacia una API.

## Arquitectura

La arquitectura utiliza un backend desarrollado con Node.js y Express, conectado a una base de datos PostgreSQL en Amazon RDS. La estructura planificada es:

`Backend Node.js/Express → Amazon RDS PostgreSQL`

## Entidades

Las entidades principales son:

- `usuarios`: personas que utilizan el sistema, incluyendo clientes y administradores.
- `servicios`: consultas, planes, evaluaciones y talleres disponibles.
- `nutricionistas`: profesionales que atienden las citas.
- `citas`: reservas realizadas por usuarios para un servicio y un nutricionista.








## Autenticación

Esta parte la hice yo (Jordana). Incluye el registro, el login y la ruta para saber quién inició sesión.

| Método | Ruta | ¿Pide token? | Para qué sirve |
|---|---|---|---|
| POST | `/api/auth/register` | No | Crear una cuenta nueva |
| POST | `/api/auth/login` | No | Iniciar sesión y recibir el token |
| GET | `/api/auth/me` | Sí | Ver los datos del usuario que inició sesión |
| PUT | `/api/auth/me` | Sí | Editar el perfil propio (nombre, apellidos, teléfono y contraseña) |
| POST | `/api/auth/renovar` | Sí | Recibir un token nuevo antes de que venza el actual |

Cuando una ruta pide token, hay que mandarlo así en los headers:
`Authorization: Bearer <token>`

### Decisiones que tomamos

- **Las contraseñas se guardan con bcrypt.** Así en la base de datos nunca queda la contraseña real, solo un hash.
- **El registro siempre crea usuarios con rol cliente.** Aunque alguien mande `"rol": "admin"`, se ignora. Los administradores no se pueden registrar solos.
- **El token dura 15 minutos** y solo guarda el id y el rol, nada de datos personales. Mientras la persona usa el sitio, el frontend pide un token nuevo cada 10 minutos con `POST /api/auth/renovar`, así la sesión no se corta.
- **En cada ruta protegida se revisa la base de datos**, no solo el token: si el administrador desactiva una cuenta o le cambia el rol, se aplica de inmediato, sin esperar a que el token venza.
- **El perfil propio no permite cambiar el rol.** `PUT /api/auth/me` solo acepta nombre, apellidos, teléfono y contraseña.
- **El login responde el mismo mensaje** si el correo no existe o si la contraseña está mala. Así nadie puede averiguar qué correos están registrados.
- **Usamos las mismas validaciones del frontend** (RUN, correo y contraseña), para que los mensajes de error sean iguales en los dos lados.

### Errores 401 y 403

| Código | Qué significa | Cuándo pasa | Mensaje |
|---|---|---|---|
| 401 | No hay sesión | No se mandó el token, venció o lo modificaron | `Debes iniciar sesión.` / `Tu sesión expiró. Vuelve a iniciar sesión.` |
| 401 | Login fallido | El correo o la contraseña están malos | `Correo o contraseña incorrectos.` |
| 403 | No tiene permiso | Hay sesión, pero el usuario no tiene el rol que pide la ruta (por ejemplo, un cliente en una ruta de admin) | `No tienes permiso para esta acción.` |
| 403 | Cuenta desactivada | El administrador desactivó la cuenta | `Tu cuenta está desactivada. Contacta a la clínica.` |

La diferencia: con **401** el backend no sabe quién eres, y con **403** sabe quién eres, pero no te deja hacer esa acción.

Para que una ruta sea solo para administradores, se agregan los dos middleware antes del controlador:

```js
router.delete('/:id', verificarToken, permitirRoles('admin'), cancelar);
```

También pueden aparecer el **400** (datos inválidos) y el **409** (el correo o el RUN ya están registrados).

### Diagrama de secuencia del login

```mermaid
sequenceDiagram
    actor U as Usuario
    participant F as Frontend (Login.jsx)
    participant R as Ruta y Controlador
    participant S as auth.service
    participant DB as PostgreSQL (RDS)

    U->>F: Escribe correo y contraseña
    F->>R: POST /api/auth/login
    R->>R: validarLogin()
    alt Datos inválidos
        R-->>F: 400 { errores }
    end
    R->>S: iniciarSesion(correo, password)
    S->>DB: Busca el usuario por correo
    DB-->>S: Usuario con su password_hash
    S->>S: bcrypt.compare()
    alt Correo o contraseña incorrectos
        S-->>R: { ok: false }
        R-->>F: 401 Correo o contraseña incorrectos
    else Datos correctos
        S->>S: jwt.sign({ id, rol })
        S-->>R: { ok: true, usuario, token }
        R-->>F: 200 { usuario, token }
        F-->>U: Sesión iniciada
    end

    Note over F,R: Después, en cada ruta protegida
    F->>R: GET /api/auth/me con el token
    R->>R: verificarToken (jwt.verify)
    alt Token inválido o vencido
        R-->>F: 401
    else Token válido
        R->>DB: Busca el usuario por id
        DB-->>R: Datos sin la contraseña
        R-->>F: 200 { usuario }
    end
```


## Módulo de citas

| Método | Ruta | ¿Necesita token? | ¿Quién puede usarla? | Qué hace |
|---|---|---|---|---|
| POST | `/api/citas` | Sí | Usuario autenticado | Crea una nueva cita para el usuario que inició sesión |
| GET | `/api/citas` | Sí | Usuario autenticado | Lista las citas propias; el administrador puede ver todas |
| GET | `/api/citas/:id` | Sí | Usuario autenticado | Obtiene una cita específica |
| PATCH | `/api/citas/:id/reprogramar` | Sí | Solo administrador | Cambia la fecha u hora de una cita |
| DELETE | `/api/citas/:id` | Sí | Solo administrador | Cambia el estado de la cita a cancelada |

El token se envía en cada solicitud protegida mediante el encabezado `Authorization: Bearer <token>`. Para crear una cita se deben enviar el servicio, el nutricionista, la fecha, la hora, el nombre, el correo y el precio. El usuario asociado se obtiene desde el token JWT mediante `req.usuario.id`, por lo que no se recibe directamente desde el frontend. El módulo valida que los campos obligatorios estén completos y que la fecha no sea anterior al día actual.

Las citas se almacenan en la tabla `citas` de PostgreSQL. Al cancelar una cita no se elimina el registro de la base de datos, sino que su estado cambia a `cancelada`.

La funcionalidad se organiza en capas: `cita.route.js` define las rutas y aplica la autenticación y los permisos; `cita.controller.js` recibe las solicitudes y envía las respuestas; `cita.service.js` contiene las validaciones y reglas de negocio; y `cita.repository.js` ejecuta las consultas SQL sobre PostgreSQL.


## Módulo de Servicios y Nutricionistas

Se implementó el backend individual para el catálogo de servicios y nutricionistas de la clínica NutriVida. El módulo permite consultar información almacenada en PostgreSQL mediante una API REST desarrollada con Node.js y Express.

### Endpoints implementados

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/servicios` | Obtiene todos los servicios registrados |
| GET | `/api/servicios/:id` | Obtiene un servicio por su ID |
| GET | `/api/nutricionistas` | Obtiene todos los nutricionistas registrados |
| GET | `/api/nutricionistas/:id` | Obtiene un nutricionista por su ID |

### Validaciones realizadas

- Se valida que el ID de un servicio sea numérico y positivo.
- Se valida que el servicio exista.
- Se valida que el nutricionista exista.
- Se responde con estado `404 Not Found` cuando el registro no existe.
- Se responde con estado `400 Bad Request` cuando el ID del servicio no es válido.
- Se valida la disponibilidad de los servicios al consultar el detalle.
- Las rutas del catálogo son públicas y no requieren autenticación.

### Arquitectura utilizada

```text
Frontend React/Vite
        ↓
Node.js + Express en EC2
        ↓
PostgreSQL en Amazon RDS

El flujo del módulo es: `Ruta → Middleware de autenticación → Controlador → Servicio → Repositorio → PostgreSQL`.




## CRUD implementados

| Recurso | Crear | Listar / Ver | Modificar | Eliminar | Responsable |
|---|---|---|---|---|---|
| Usuarios | POST /api/auth/register | GET /api/usuarios | PUT /api/usuarios/:id | DELETE /api/usuarios/:id | Jordana |
| Citas | POST /api/citas | GET /api/citas y GET /api/citas/:id | PATCH /api/citas/:id/reprogramar | DELETE /api/citas/:id (la deja cancelada) | Vicente |
| Servicios | — | GET /api/servicios y GET /api/servicios/:id | — | — | Davis |
| Nutricionistas | — | GET /api/nutricionistas y GET /api/nutricionistas/:id | — | — | Davis |

### Administración de usuarios

Listar, modificar y eliminar son solo para administradores (usan verificarToken y permitirRoles('admin')). Siguen las mismas reglas del frontend:

- Si la contraseña viene vacía al modificar, se mantiene la actual.
- El correo y el RUN no se pueden repetir (responde 409).
- No se puede eliminar al único administrador (responde 409).
- No se puede eliminar a un usuario que tiene citas registradas (responde 409).

Sin token responde **401**; con un usuario que no es admin responde **403**.

### Roles y cuentas

| Rol | En la clínica | Qué puede hacer |
|---|---|---|
| `admin` | Administrador | Todo el panel: usuarios, roles, catálogo, citas y reportes |
| `nutricionista` | Nutricionista | Cuenta vinculada a un profesional (`nutricionista_id`) |
| `cliente` | Paciente | Agendar y ver sus citas, editar su perfil |

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/usuarios/:id` | Ver un usuario |
| GET | `/api/usuarios/:id/citas` | Historial de citas de un usuario |
| PATCH | `/api/usuarios/:id/estado` | Activar o desactivar una cuenta (`{ "activo": false }`) |

- El registro público siempre crea pacientes; los otros roles los asigna un administrador.
- Para el rol nutricionista hay que indicar qué profesional es (`nutricionistaId`).
- Desactivar no borra: la persona no puede entrar, pero sus citas e historial se conservan.
- El administrador no puede desactivarse a sí mismo ni desactivar al único administrador activo (409).

## Ficha clínica, mediciones y plan alimenticio

Los datos clínicos solo los ven el propio paciente y el nutricionista que lo atiende (el que tiene citas con él). El paciente solo puede leer los suyos; el nutricionista registra y edita. El administrador y los demás profesionales reciben 403, para proteger la privacidad de los datos de salud.

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| GET | `/api/pacientes` | Nutricionista | Lista sus pacientes |
| GET | `/api/pacientes/:id/ficha` | Paciente (el suyo) o su nutricionista | Ficha, mediciones con IMC, plan vigente, planes anteriores y progreso |
| PUT | `/api/pacientes/:id/ficha` | Su nutricionista | Crea o actualiza la ficha |
| POST | `/api/pacientes/:id/mediciones` | Su nutricionista | Registra peso, talla y cintura (no en fecha futura) |
| POST | `/api/pacientes/:id/plan` | Su nutricionista | Registra un plan nuevo, que pasa a ser el vigente |

Las tablas se crean con `db/migracion_fichas.sql`. Las pruebas de estas reglas están en `tests/ficha.service.test.js` (`npm test`).

## Contacto

El formulario de la página /contacto guarda los mensajes en la tabla `mensajes_contacto`. Enviar es público (con validación en el servidor y máximo 5 mensajes cada 15 minutos por IP); leerlos es solo para administradores.

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| POST | `/api/contacto` | Cualquiera | Envía un mensaje |
| GET | `/api/contacto?pendientes=true` | Admin | Lista los mensajes (o solo los no leídos) |
| PATCH | `/api/contacto/:id` | Admin | Marca un mensaje como leído (`{ "leido": true }`) |

## Reportes

Solo para administradores. Todo se calcula con consultas SQL sobre la base real y muestra solo datos administrativos (cantidades, estados y montos), sin información clínica.

| Método | Ruta | Qué entrega |
|---|---|---|
| GET | `/api/reportes/resumen` | Totales del dashboard y últimas 5 solicitudes |
| GET | `/api/reportes/citas?desde=&hasta=&nutricionistaId=` | Atenciones por mes y por estado, distribución por nutricionista, tasa de inasistencia e ingresos por servicio |
