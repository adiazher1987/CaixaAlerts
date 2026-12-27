# Modelo de datos, API y patrones

Describe lo que existe hoy. Actualízalo en el mismo cambio que modifique un modelo o una ruta.
Los campos exactos están en `<dominio>.model.ts` y los límites de validación en `<dominio>.validation.ts`.

## Roles
De mayor a menor: `superadmin` 5, `responsable_cliente` 4, `responsable_grupo` 3, `responsable_guardia` 2,
`miembro_guardia` 1, `readonly` 0 (`ROLE_ESCALATION_LEVEL` en `packages/types`).

## Colecciones
| Modelo | Campos principales | Notas |
|---|---|---|
| `User` | email (único), name, phone, role, groupId, isActive, loginAttempts, lockedUntil | `passwordHash` no sale nunca en una consulta normal ni en JSON. Se asigna la contraseña y el modelo calcula el hash al guardar. Baja lógica con `isActive` |
| `Session` | userId, tokenHash, previousTokenHash, pushToken, expiresAt, absoluteExpiresAt | MongoDB la borra al caducar. Un dispositivo por sesión |
| `NodoEstructura` | nombre, tipo (`cliente`, `agrupacion`, `guardia`), parentId, contactosAlerta, responsables, miembros, aplicaciones | El árbol. Solo `cliente` es raíz; una guardia no tiene hijos. `aplicaciones`: idCliente, nombre, descripcion |
| `Incident` | title, description, application, severity, status, version, originGroupId, guardiaId, involvedGroupIds, escalationChain, currentEscalationLevel, assignedToId, participantIds, slaDeadline, timeline | `originGroupId` la recibió; `guardiaId` la gestiona ahora. Historial y notas son eventos de `timeline` |
| `Notification` | userId, type, title, body, data, isRead, push | Centro de notificaciones y cola de envío al móvil. `push` no sale en la API |

- Estados: `open` → `in_progress` → `resolved` → `closed`; `escalated` mientras el nuevo nivel no la atienda. `acknowledged` solo existe en datos antiguos.
- Tipos de nota: `comment`, `hypothesis`, `action`, `finding`.
- SLA desde la creación: P1 4 h, P2 8 h, P3 24 h, P4 72 h. Se calcula al crear.

## API
Prefijo `/api/v1`. Todo exige sesión salvo `login` y `refresh`. Fuera del prefijo: `/health` y `/ready`.
Errores: `{ success: false, error, message, statusCode, details? }`.

| Ruta | Métodos | Quién |
|---|---|---|
| `/auth/login`, `/auth/refresh` | POST | Público, con límite de intentos |
| `/auth/logout`, `/auth/me` | POST, GET | Con sesión |
| `/users`, `/users/:id` | GET, POST, PATCH, DELETE (desactiva) | `superadmin`, `responsable_grupo`, según `user.policy.ts` |
| `/users/:id/unlock` | POST | Igual |
| `/estructura`, `/estructura/:id` | GET | Con sesión |
| | POST, PATCH | `superadmin`, `responsable_grupo` |
| | DELETE, solo sin hijos ni incidencias activas | `superadmin` |
| `/incidents`, `/incidents/:id` | GET | Con sesión |
| `/incidents` | POST | Todos menos `readonly`; coordinadores o miembros de esa guardia |
| `/incidents/:id/` + `take`, `escalate`, `transfer`, `severity`, `resolve`, `reopen`, `close`, `comments` | POST | Según `incident.policy.ts`. Todas llevan `version`, salvo `comments`, y devuelven la ficha completa |
| `/notifications`, `/notifications/unread-count` | GET | Las propias |
| `/notifications/mark-read`, `mark-all-read` | POST | Las propias |
| `/notifications/push-token` | PUT | El dispositivo de la sesión |

El cliente ya declara `/reports/*`, pero el backend no lo tiene.

## Patrones: copia el ejemplo
| Para | Mira |
|---|---|
| Módulo de backend completo | `modules/users/`: rutas, controlador, servicio, política, validación, modelo |
| Validar entrada | `parse(schema, req.body)`; IDs con `idParams` y `objectId()` de `utils/validation.ts` |
| Usuario y permisos | `authenticate`, `authorize(...roles)`, `currentUser(req)`; permisos sobre un recurso, en `<dominio>.policy.ts` |
| Errores | `throw new AppError(403, 'FORBIDDEN', 'mensaje')`. Express 5 recoge los de funciones `async`: sin `try/catch` |
| Test de API | `incident.test.ts` con `useTestDatabase()`, `createUser()` y `loginAs()` |
| Llamada nueva desde la app | endpoint en `packages/api-client/src/endpoints` → hook en `apps/mobile/src/hooks` (`useUsers.ts`) → pantalla |
| Acción nueva sobre una incidencia | política → servicio (`apply`) → ruta → `incidents.endpoints.ts` → `ActionForm.tsx` → texto en `incidents.json` |
| Código distinto en web | fichero `.web.ts` junto al original (`secureStorage`) |
| Estado global | Zustand solo para la sesión; los datos del servidor, en React Query |
