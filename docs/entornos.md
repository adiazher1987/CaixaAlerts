# Entornos, compilación y secretos

## Qué se genera
| Entrega | Orden | Entornos | Selector |
|---|---|---|---|
| App de desarrollo (Android, iOS) | `npm run build:app:dev -w mobile` | TST, PRE y PRO | Sí |
| App de PRO (Android, iOS) | `npm run build:app:pro -w mobile` | PRO | No |
| Web TST / PRE / PRO | `npm run build:web:tst -w mobile` (`pre`, `pro`) → `apps/mobile/dist/<entorno>` | El suyo | No |

`APP_TARGET` es obligatorio: sin él, o con una errata, la compilación falla.
Las dos apps tienen identificador propio y pueden convivir en el mismo móvil.

## En local
Con MongoDB en `localhost:27017`, desde la raíz y sin ningún `.env`:

```bash
npm run dev:backend                             # API en http://localhost:3000/api/v1
npm run user:admin -w backend -- tu@email.com   # solo la primera vez: crea el superadmin
npm run dev:web                                 # web en http://localhost:8081, elige LOCAL
```

El selector añade LOCAL cuando existe `APP_LOCAL_API_URL`.

### iOS en el simulador
Con Xcode, CocoaPods y la API en marcha. No hace falta Firebase ni un iPhone; sin Firebase no hay push.

```bash
cd apps/mobile
export APP_TARGET=dev APP_LOCAL_API_URL=http://localhost:3000/api/v1
npx expo prebuild --platform ios    # genera ios/; repítelo si cambia app.config.ts o una dependencia nativa
npm run dev                         # sirve el código; si dev:web ya está en marcha, vale ese
open ios/*.xcworkspace              # elige un simulador y pulsa Run
```

El proyecto generado guarda `APP_TARGET` en `ios/.xcode.env`, porque Xcode no lee las variables de la terminal.

## Backend
Un despliegue por entorno, con `APP_ENV`, base de datos, clave JWT y proyecto de Firebase propios.
No arranca en TST, PRE ni PRO si falta un secreto, si MongoDB no usa TLS o si `CORS_ORIGINS` no son orígenes https exactos.
Los nombres de las variables están en [.env.example](../.env.example).

`TRUST_PROXY_HOPS` debe ser el número exacto de proxies: si no, el límite de peticiones cuenta mal las IP.
Ese límite se guarda en memoria: con varias instancias hace falta un almacén compartido.

## Web
- La web y su API deben compartir dominio registrable (`app.ejemplo.com` y `api.ejemplo.com`): la cookie de sesión es `SameSite=Strict`.
- El servidor web devuelve `index.html` en las rutas que no son ficheros.
- Cabeceras que debe enviar cada sitio:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  - `Content-Security-Policy: default-src 'self'; connect-src 'self' <origen de la API>; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'`
  - `X-Content-Type-Options: nosniff` y `Referrer-Policy: no-referrer`

La CSP es una propuesta: hay que probarla en TST antes de llevarla a PRO.

## Firebase
Cada app pertenece a un solo proyecto de Firebase. Una app de desarrollo asociada al proyecto de TST
no recibe avisos enviados por PRE o PRO, aunque el selector apunte allí.
Sin esos ficheros solo se puede generar la app de desarrollo, y no recibe push. PRO falla sin ellos.
Se entregan al compilar con `GOOGLE_SERVICES_JSON` y `GOOGLE_SERVICE_INFO_PLIST`.

## Secretos
Viven en el gestor de secretos de la plataforma, en GitHub Actions o en EAS, uno distinto por entorno.
`npm run check:secrets` y el CI buscan claves conocidas en el repo. Si se filtra una, se rota: borrarla de git no basta.
