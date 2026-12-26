# Arquitectura de CaixAlertas

Revisado contra el código el 2026-12-26 (Claude y Codex, por separado).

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
- **Permisos calculados desde la base de datos**, no solo desde el rol del JWT.

## Defectos conocidos
Quita cada línea al corregirla.

**Bloquean el uso**
- Nadie recibe avisos: `notifyActiveGuardia` busca turnos (`Guardia`) que ninguna ruta crea; no consulta el árbol.
- La renovación de sesión lee `data.accessToken`, pero la respuesta es `data.data.accessToken` (`packages/api-client/src/client.ts`).
- El escalado omite al responsable de guardia y permite saltar niveles; cualquier rol operativo actúa sobre cualquier incidencia.
- Sin backend: listado y lectura de notificaciones, informes, grupos, turnos, cierre y cambio de contraseña.
- Resolver usa `Alert.prompt`: solo funciona en iOS. Comentar no tiene pantalla.
- `checkSlaBreaches` no se ejecuta nunca. En web no hay push.

**Seguridad**
- `responsable_grupo` puede asignar `superadmin`; usuarios y estructura no validan la entrada ni el ámbito.
- `responsable_grupo` sin `groupId` ve a todos los usuarios, y ninguna pantalla asigna `groupId`.
- `acknowledge` permite que `incidentId` del cuerpo sustituya al de la URL.
- Filtros de incidencias sin validar; `search` llega como expresión regular y anula el filtro de grupo.
- Los refresh tokens no se revocan. Cerrar sesión no borra el token push del dispositivo.
- En web los tokens están en `localStorage`. Los logs incluyen emails y tokens FCM.
- `.env.development`, `.env.staging` y `.env.production` están en git.
- La versión release de Android se firma con la clave de depuración.

## Plataformas
| | Empaqueta | Falta para usarla |
|---|---|---|
| Web | Sí | Push web, sesión más segura |
| Android | Sí | JDK 17, `ANDROID_HOME`, `google-services.json`, firma propia |
| iOS | Sí | Xcode completo, `GoogleService-Info.plist`, cuenta Apple y clave APNs |

`app.config.ts` también cita `assets/notification.wav`, que no existe en el repo.
