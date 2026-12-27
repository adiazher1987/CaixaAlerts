import { applicationDefault, cert, initializeApp, type App } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'
import type { PushMessage } from '@caixalertas/types'
import { config } from '../../config'
import { logger } from '../../utils/logger'

const UNREGISTERED = 'messaging/registration-token-not-registered'
/** Límite de FCM por envío. */
const BATCH_SIZE = 500

let firebaseApp: App | null = null

export const initFirebase = (): void => {
  const { projectId, clientEmail, privateKey } = config.firebase
  if (!projectId) {
    logger.warn('Firebase sin configurar: avisos push desactivados')
    return
  }
  // Sin clave privada se usa la identidad de la plataforma, que es la opción recomendada
  const credential = privateKey
    ? cert({ projectId, clientEmail, privateKey })
    : applicationDefault()
  firebaseApp = initializeApp({ credential, projectId })
}

/** Envía el aviso y devuelve los tokens que Firebase ya no reconoce. */
export const sendPush = async (tokens: string[], message: PushMessage): Promise<string[]> => {
  if (!firebaseApp || tokens.length === 0) return []

  const invalid: string[] = []
  for (let start = 0; start < tokens.length; start += BATCH_SIZE) {
    const batch = tokens.slice(start, start + BATCH_SIZE)
    const { responses, successCount, failureCount } = await getMessaging(
      firebaseApp,
    ).sendEachForMulticast({
      tokens: batch,
      notification: { title: message.title, body: message.body },
      ...(message.data ? { data: message.data } : {}),
      android: { priority: 'high', notification: { channelId: 'incidents' } },
      apns: { headers: { 'apns-priority': '10' }, payload: { aps: { sound: 'default' } } },
    })
    logger.info('Push enviado', { successCount, failureCount })
    responses.forEach((response, index) => {
      const token = batch[index]
      if (token && response.error?.code === UNREGISTERED) invalid.push(token)
      else if (response.error) logger.warn('Push fallido', { code: response.error.code })
    })
  }
  return invalid
}
