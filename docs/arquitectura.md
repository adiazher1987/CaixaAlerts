# Arquitectura de CaixAlertas

Revisado contra el código el 2026-12-27. Entornos y despliegue: [entornos.md](entornos.md).

## Para qué existe
NTT Data tiene varios grupos (G8 Arquitectura, G9 Data, G10 Aplicaciones…) con guardias 24x7 en CaixaBank. La app resuelve dos problemas:
- No se ve qué llamadas nocturnas ha habido, ni por grupo ni en toda la cuenta.
- Las guardias de distintos grupos se comunican a través de CaixaBank, no directamente entre ellas.

El login con email y contraseña es provisional: la idea es sustituirlo por el corporativo (OIDC o SAML).

## Dominio
El árbol `NodoEstructura` define a quién se avisa. La cadena de una guardia es:

| Nivel | Nodo | Personas |
|---|---|---|
| 1 | Guardia | `miembros` |
| 2 | Guardia | `responsables` |
| 3 y siguientes | Agrupaciones, de abajo arriba | `contactosAlerta` |
| Último | Cliente | `contactosAlerta` |

La guardia tiene además sus `aplicaciones`.

## Ciclo de una incidencia
Código: `apps/backend/src/modules/incidents` (`incident.escalation.ts`, `incident.policy.ts`, `incident.service.ts`).

- **Crear**: avisa a los miembros de la guardia (o a sus responsables, si no hay miembros). Sin nadie en la guardia, se rechaza.
- **Atender**: la persona queda como responsable visible. Otra avisada puede relevarla.
- **Escalar**: sube al siguiente nivel de la guardia actual, con motivo. Los niveles sin personas activas se pasan de largo y queda anotado.
- **Traspasar**: pasa a otra guardia, también de otro árbol, con motivo. Empieza en su primer nivel. El plazo no se reinicia.
- **Cambiar prioridad**: recalcula el plazo desde la creación.
- **Resolver → reabrir o cerrar**. Cerrada no admite cambios.

| Quién | Puede |
|---|---|
| Cualquiera con sesión | Ver todo |
| Nivel actual | Escalar; atender una pendiente |
| Niveles ya avisados de la guardia actual | Traspasar, cambiar prioridad, resolver, reabrir, cerrar, relevar |
| Quien ya participó (guardia anterior, quien la creó) | Anotar |
| `superadmin` | Todo, para desbloquear |

Escalar es siempre decisión de una persona. Nada sube solo por tiempo.
Pendiente de confirmar: repetir el aviso si nadie responde.

## Decisiones técnicas
- **Cadena copiada en la incidencia** (`escalationChain`): mover el árbol no afecta a las abiertas. Las personas se leen en cada momento.
- **Cambios atómicos con `version`**: la app envía la que veía. Si otro se adelantó, responde 409. Las notas no la cambian.
- **Historial (`timeline`) que solo crece**: se guarda en la misma operación que el cambio y ninguna ruta lo edita. El texto de cada evento lo compone la app, en su idioma, con `type` y `metadata`.
- **Avisos que no se pierden**: se guardan en la incidencia (`pendingNotices`) en la misma operación que el cambio, se reparten a `Notification` y se envían (`Notification.push`): hasta 5 intentos y baja de tokens inválidos. `jobs.ts` hace los reintentos y marca el SLA vencido.
- **`actions` en la ficha**: el servidor dice qué puede hacer cada persona y la app solo lo muestra.
- **Permisos calculados desde la base de datos**: el token solo identifica usuario y sesión. Un cambio de rol o una baja se aplican al momento.
- **Sesiones revocables**: colección `Session` con el hash del refresh token. Rota en cada uso; reutilizar uno antiguo cierra la sesión.
  El token push cuelga de la sesión: al salir, el dispositivo deja de recibir avisos.
- **Roles**: cada uno gestiona solo roles inferiores al suyo (`user.policy.ts`); solo `superadmin` gestiona todos.
- **Variantes en compilación**: Metro cambia `EnvironmentGate` por `EnvironmentGate.locked` fuera de `dev`, así el selector no llega a la app.
- **Sin biometría ni actualizaciones OTA** por ahora: la biometría anterior guardaba la contraseña y no llegaba a activarse.

## Defectos conocidos
Quita cada línea al corregirla.

- El push no se ha probado en un móvil real y en web no existe: allí el aviso solo está en Notificaciones.
- Sin backend: informes y cambio de contraseña por el propio usuario.
- `responsable_grupo` sin `groupId` ve a todos los usuarios, y ninguna pantalla asigna `groupId`.
- `responsable_grupo` puede editar cualquier nodo de la estructura, también de otros grupos.
- Los `.env.*` antiguos siguen en el historial de git: hay que rotar los valores que sean reales.

## Plataformas
| | Compila | Probada | Falta para publicarla |
|---|---|---|---|
| Web | Sí | Sesión, usuarios y ciclo completo de una incidencia, en Chrome y en local | Dominios reales y push web |
| Android | Paquete JS | No | JDK 17, `ANDROID_HOME`, ficheros de Firebase, firma |
| iOS | Paquete JS | No | Xcode 26.4 o posterior, ficheros de Firebase, cuenta Apple y clave APNs |
