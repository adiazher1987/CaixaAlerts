# Plan

Cada fase termina con `npm run verify` y `npm run verify:bundles` en verde.

## 0. Base para desarrollar con agentes
- [x] Tipos, lint y primeros tests funcionando
- [x] Contexto y límites comunes para Claude y Codex
- [ ] Las mismas comprobaciones en GitHub Actions
- [ ] Sacar de git los `.env.*` y rotar los valores que sean reales

## 1. Sesión y permisos
- [ ] La sesión se renueva sola al caducar; test del cliente con la respuesta real
- [ ] Nadie puede asignar un rol superior al suyo; test de rechazo
- [ ] Toda entrada validada; el ID de la URL no se puede sustituir
- [ ] Cerrar sesión revoca la sesión y desvincula el dispositivo

## 2. Escalado y avisos
- [ ] Elegir la aplicación determina la guardia
- [ ] Recorrido guardia → responsable → agrupaciones → cliente, sin saltos y solo por quien tiene el nivel
- [ ] Cada nivel recibe su aviso, con reintentos
- [ ] Dos acciones simultáneas producen un solo cambio
- [ ] Derivación lateral a otra guardia

## 3. Seguimiento común
- [ ] Comentarios, "en curso", resolver y cerrar en las tres plataformas
- [ ] Centro de notificaciones y refresco automático
- [ ] Informes por periodo, grupo, severidad y SLA

## 4. Publicación
- [ ] Un único proyecto nativo; identificadores y Firebase por entorno
- [ ] Firma de Android, APNs de iOS y push web
- [ ] Login, push, escalado y resolución probados en dispositivos reales
