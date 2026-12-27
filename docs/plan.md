# Plan

Cada fase termina con `npm run verify` y `npm run verify:bundles` en verde.

## 0. Base para desarrollar con agentes
- [x] Tipos, lint y primeros tests funcionando
- [x] Contexto y límites comunes para Claude y Codex
- [ ] Las mismas comprobaciones en GitHub Actions: el fichero se quitó porque el acceso de SourceTree no tiene permiso `workflow`
- [x] Últimas versiones compatibles, sin vulnerabilidades conocidas en producción
- [x] TST, PRE y PRO por variables de compilación; selector solo en la app de desarrollo
- [x] Sacar de git los `.env.*`
- [ ] Rotar los valores de los `.env.*` que sean reales: siguen en el historial
- [ ] Dominios reales en `config/environments.ts`
- [x] Carpetas nativas fuera de git: las genera Expo

## 1. Sesión y permisos
- [x] La sesión se renueva sola al caducar; test del cliente con la respuesta real
- [x] Nadie puede asignar un rol superior al suyo; test de rechazo
- [x] Toda entrada validada; el ID de la URL no se puede sustituir
- [x] Cerrar sesión revoca la sesión y desvincula el dispositivo
- [ ] Ámbito de `responsable_grupo` sin `groupId` y pantalla para asignarlo
- [ ] Desbloqueo biométrico sin guardar la contraseña

## 2. Escalado y avisos
- [x] Recorrido guardia → responsables → agrupaciones → cliente, solo por quien tiene el nivel
- [x] Traspaso a otra guardia, también de otro árbol
- [x] Cada nivel recibe su aviso, con reintentos
- [x] Dos acciones simultáneas producen un solo cambio
- [ ] Push recibido en un móvil real, que abra la ficha también con la app cerrada
- [ ] Elegir la aplicación determina la guardia; nuevos datos del alta

## 3. Seguimiento común
- [x] Notas, atender, prioridad, resolver, reabrir y cerrar, con historial completo
- [x] Centro de notificaciones y refresco automático
- [ ] Adjuntos y capturas en la incidencia
- [ ] Informes por periodo, grupo, severidad y SLA

## 4. Publicación
- [ ] Firebase por entorno
- [ ] Firma de Android, APNs de iOS y push web
- [ ] Login, push, escalado y resolución probados en dispositivos reales
