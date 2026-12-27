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

export const isPushEnabled = (): boolean => firebaseApp !== null

export interface PushResult {
  delivered: number
  /** Fallos temporales: merece la pena reintentar. */
  failed: number
  /** Tokens que Firebase ya no reconoce. */
  invalid: string[]
}

export const sendPush = async (tokens: string[], message: PushMessage): Promise<PushResult> => {
  const result: PushResult = { delivered: 0, failed: 0, invalid: [] }
  if (!firebaseApp) return result

  for (let start = 0; start < tokens.length; start += BATCH_SIZE) {
    const batch = tokens.slice(start, start + BATCH_SIZE)
    const { responses } = await getMessaging(firebaseApp).sendEachForMulticast({
      tokens: batch,
      notification: { title: message.title, body: message.body },
      ...(message.data ? { data: message.data } : {}),
      android: { priority: 'high', notification: { channelId: 'incidents' } },
      apns: { headers: { 'apns-priority': '10' }, payload: { aps: { sound: 'default' } } },
    })
    responses.forEach((response, index) => {
      const token = batch[index]
      if (response.success) result.delivered++
      else if (token && response.error?.code === UNREGISTERED) result.invalid.push(token)
      else {
        result.failed++
        logger.warn('Push fallido', { code: response.error?.code })
      }
    })
  }
  return result
}
