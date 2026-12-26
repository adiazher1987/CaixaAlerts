# CaixAlertas: guía para agentes

App para avisar, escalar y seguir incidencias de guardias 24x7. Android, iOS y web comparten
frontal (`apps/mobile`, Expo) y backend (`apps/backend`, Express + MongoDB).

Lee antes de cambiar comportamiento:
- [docs/arquitectura.md](docs/arquitectura.md): dominio, reglas de escalado, estado real y defectos conocidos.
- [docs/plan.md](docs/plan.md): fases y criterios de aceptación. Actualízalo al cerrar un punto.

`PROJECT.md` y `memory/` son históricos y describen funciones que no existen. Si se contradicen
con el código o con `docs/`, no los sigas.

## Mapa
- `apps/backend/src/modules/<dominio>`: rutas → controlador → servicio → modelo.
- `apps/mobile/app`: pantallas (expo-router). `apps/mobile/src`: hooks, stores y servicios.
- `packages/types`: contrato compartido. `packages/api-client`: SDK HTTP. `packages/i18n`: es, ca, en.
- `apps/mobile/android` es el proyecto Android válido. `android/` e `ios/` de la raíz son restos: no los edites.

## Comprobaciones
- `npm run verify`: tipos, lint y tests. Obligatorio antes de dar algo por terminado.
- `npm run verify:bundles`: empaqueta web, Android e iOS. Obligatorio si tocas `apps/mobile`,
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
- Código de plataforma: usa `Platform.OS`, no `typeof window`. `Alert.prompt` solo existe en iOS.
- Textos visibles en `packages/i18n`, en los tres idiomas.
- No registres en logs emails, teléfonos ni tokens.

## Límites
- No leas ni muestres valores de `.env*` (salvo `.env.example`), keystores, `google-services.json`
  ni `GoogleService-Info.plist`. Los nombres de variables sí se pueden citar.
- Pide permiso antes de: commit, push, publicar o lanzar builds en la nube (EAS), usar entornos de
  staging o producción, borrar o migrar datos, y añadir dependencias.
- No uses `npm audit fix --force`: rompe versiones de Expo. Las dependencias nativas se instalan con `npx expo install`.
