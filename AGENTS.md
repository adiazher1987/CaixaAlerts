# CaixAlertas: guía para agentes

App para avisar, escalar y seguir incidencias de guardias 24x7. Android, iOS y web comparten
frontal (`apps/mobile`, Expo) y backend (`apps/backend`, Express + MongoDB).

Este fichero basta para empezar. No recorras el proyecto: abre solo el documento que pida la tarea.

| Si tocas | Lee |
|---|---|
| Datos, rutas, permisos o una pantalla nueva | [docs/modelo-y-api.md](docs/modelo-y-api.md) |
| Escalado, avisos o reglas de negocio | [docs/arquitectura.md](docs/arquitectura.md) |
| Compilación, despliegue, Firebase o secretos | [docs/entornos.md](docs/entornos.md) |
| Qué hacer a continuación | [docs/plan.md](docs/plan.md) |

Mantén esos documentos al día en el mismo cambio. Si contradicen el código, manda el código: corrige el documento.
No guardes en ellos historia ni detalles que se ven en el código.

## Mapa
- `apps/backend/src/modules/<dominio>`: rutas → controlador → servicio → modelo.
- `apps/mobile/app`: pantallas (expo-router). `apps/mobile/src`: hooks, stores y servicios.
- `packages/types`: contrato compartido. `packages/api-client`: SDK HTTP. `packages/i18n`: es, ca, en.
- Las carpetas nativas `android/` e `ios/` se generan con Expo a partir de `app.config.ts` y no se versionan. No las edites.

## Entornos
- Tres entornos, TST, PRE y PRO, desde un solo código. No crees ramas ni copias por entorno.
- `APP_TARGET` (`dev|tst|pre|pro`) decide qué app o web se compila; `APP_ENV` (`local|tst|pre|pro`), qué backend arranca.
- El selector de entorno solo existe en `dev`. PRO no puede contener ni el selector ni direcciones de TST o PRE:
  lo comprueba `verify:bundles`.
- Las direcciones públicas están en `apps/mobile/config/environments.ts`. Sin condiciones por entorno en las pantallas.

## Secretos
- Ninguna clave, contraseña ni token en ficheros del repo, tampoco de ejemplo o de prueba. `.env.example` solo lleva nombres.
- El backend lee variables del proceso, o `NOMBRE_FILE` con un fichero montado. No añadas `dotenv`.
- Nada secreto en `app.config.ts` ni en `EXPO_PUBLIC_*`: acaba dentro de la app.

## Versiones
- Usa la última versión estable compatible con el SDK de Expo; `npx expo install --check` manda sobre `npm outdated`.
- Antes de usar una API de una librería actualizada, mira su documentación: Expo, Mongoose y Express han cambiado.
- `npm audit --omit=dev` debe dar 0. Los `overrides` de `package.json` corrigen dependencias indirectas: quítalos cuando sobren.

## Comprobaciones
- `npm run verify`: secretos, tipos, lint y tests. Obligatorio antes de dar algo por terminado.
- `npm run verify:bundles`: compila las variantes y comprueba qué lleva cada una. Obligatorio si tocas `apps/mobile`,
  `packages/` o dependencias.
- Empaquetar no demuestra que funcione en un dispositivo. Di siempre qué plataformas has probado de verdad.
- Los tests no usan los `.env` ni servicios reales. Todo cambio de permisos lleva un test que demuestre el rechazo.

## Reglas del producto
- Al abrir una incidencia siempre se avisa a la guardia de la aplicación afectada.
- Escalar es decisión de una persona del nivel actual, de nivel en nivel. Nunca automático por tiempo.
- Todos ven el mismo estado, historial y comentarios.

## Reglas de código
- El backend decide los permisos, por rol y por incidencia concreta. Ocultar un botón no es seguridad.
- Valida con Joi todo `body`, `query` y `params`; no pases `req.body` directo a un modelo. El ID de la URL manda.
- Un cambio de API se hace a la vez en `types`, backend, `api-client` y pantalla.
- Las respuestas van envueltas: `{ success, data, statusCode }`.
- Sesión: el refresh token va en una cookie HttpOnly en web y en SecureStore en el móvil. Nunca en `localStorage`.
- Diálogos de confirmación: `askConfirmation`, porque `Alert.alert` no funciona en web.
- Código de plataforma: usa `Platform.OS`, no `typeof window`. `Alert.prompt` solo existe en iOS.
- Textos visibles en `packages/i18n`, en los tres idiomas.
- No registres en logs emails, teléfonos ni tokens.

## Límites
- No leas ni muestres valores de `.env*` (salvo `.env.example`), keystores, `google-services.json`
  ni `GoogleService-Info.plist`. Los nombres de variables sí se pueden citar.
- Pide permiso antes de: commit, push, publicar o lanzar builds en la nube (EAS), usar entornos de
  staging o producción, borrar o migrar datos, y añadir dependencias.
- No uses `npm audit fix --force`: rompe versiones de Expo. Las dependencias nativas se instalan con `npx expo install`.
