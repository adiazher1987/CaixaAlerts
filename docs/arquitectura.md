# Arquitectura de CaixAlertas

Revisado contra el código el 2026-12-27. Entornos y despliegue: [entornos.md](entornos.md).

## Para qué existe
NTT Data tiene varios grupos (G8 Arquitectura, G9 Data, G10 Aplicaciones…) con guardias 24x7 en CaixaBank. La app resuelve dos problemas:
- No se ve qué llamadas nocturnas ha habido, ni por grupo ni en toda la cuenta.
- Las guardias de distintos grupos se comunican a través de CaixaBank, no directamente entre ellas.

El login con email y contraseña es provisional: la idea es sustituirlo por el corporativo (OIDC o SAML).

## Dominio
El árbol `NodoEstructura` define a quién se avisa:

| Nivel | Nodo | Destinatarios |
|---|---|---|
| 1 | Guardia | `miembros` |
| 2 | Guardia | `responsables` |
| 3 y siguientes | Agrupación (puede haber varias anidadas) | `contactosAlerta` |
| Último | Cliente | `contactosAlerta` |

La guardia tiene además sus `aplicaciones`: la aplicación afectada determina la guardia.

## Reglas de escalado (objetivo, aún sin implementar)
Confirmadas por el responsable del producto:
1. Al crear la incidencia se avisa siempre al nivel 1.
2. El operador escala a su responsable; cada responsable decide si sube al siguiente nivel.

Propuestas, pendientes de confirmar:
- Sin respuesta: se repite el aviso y se marca, pero no se sube solo.
- `superadmin` puede escalar si un nivel queda bloqueado.
- Derivar a otra guardia es lateral: empieza en el nivel 1 de la guardia de destino.

## Decisiones técnicas
- **Se mantiene el árbol actual.** Codex propuso políticas de escalado versionadas aparte. Se descarta por ahora:
  duplicarían el árbol. Se adopta la parte útil: guardar en la incidencia una copia de su cadena de escalado.
- **Cambios de estado atómicos** con un número de versión: si dos personas actúan a la vez, la segunda recibe 409.
- **Avisos guardados antes de enviarse**, con reintentos y baja de tokens inválidos. El centro de notificaciones es la fuente de verdad, no el push.
- **Permisos calculados desde la base de datos**: el token solo identifica usuario y sesión. Un cambio de rol o una baja se aplican al momento.
- **Sesiones revocables**: colección `Session` con el hash del refresh token. Rota en cada uso; reutilizar uno antiguo cierra la sesión.
  El token push cuelga de la sesión: al salir, el dispositivo deja de recibir avisos.
- **Roles**: cada uno gestiona solo roles inferiores al suyo (`user.policy.ts`); solo `superadmin` gestiona todos.
- **Variantes en compilación**: Metro cambia `EnvironmentGate` por `EnvironmentGate.locked` fuera de `dev`, así el selector no llega a la app.
- **Sin biometría ni actualizaciones OTA** por ahora: la biometría anterior guardaba la contraseña y no llegaba a activarse.

## Defectos conocidos
Quita cada línea al corregirla.

**Bloquean el uso**
- Nadie recibe avisos: `notifyActiveGuardia` busca turnos (`Guardia`) que ninguna ruta crea; no consulta el árbol.
- El escalado omite al responsable de guardia y permite saltar niveles; cualquier rol operativo actúa sobre cualquier incidencia.
- Sin backend: informes, grupos, turnos, cierre y cambio de contraseña por el propio usuario.
- Resolver usa `Alert.prompt`: solo funciona en iOS. Comentar no tiene pantalla.
- `checkSlaBreaches` no se ejecuta nunca. En web no hay push.

**Seguridad**
- `responsable_grupo` sin `groupId` ve a todos los usuarios, y ninguna pantalla asigna `groupId`.
- `responsable_grupo` puede editar cualquier nodo de la estructura, también de otros grupos.
- La derivación acepta cualquier guardia como destino, y los cambios de estado simultáneos no se controlan (plan, fase 2).
- Los `.env.*` antiguos siguen en el historial de git: hay que rotar los valores que sean reales.

## Plataformas
| | Compila | Probada | Falta para publicarla |
|---|---|---|---|
| Web | Sí | Login, sesión, usuarios y salida en Chrome, en local | Dominios reales y push web |
| Android | Paquete JS | No | JDK 17, `ANDROID_HOME`, ficheros de Firebase, firma |
| iOS | Paquete JS | No | Xcode 26.4 o posterior, ficheros de Firebase, cuenta Apple y clave APNs |
