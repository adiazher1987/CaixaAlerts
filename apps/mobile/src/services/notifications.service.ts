import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { Platform } from 'react-native'
import { getApiClient } from '@caixalertas/api-client'
import { getApps } from '@react-native-firebase/app'
import {
  getMessaging,
  getToken,
  isDeviceRegisteredForRemoteMessages,
  onTokenRefresh,
  registerDeviceForRemoteMessages,
} from '@react-native-firebase/messaging'
import { queryClient } from '../core/queryClient'
import { useAuthStore } from '../stores/auth.store'

const CHANNEL_ID = 'incidents'

Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
})

/** Una app de desarrollo puede compilarse sin los ficheros de Firebase: funciona, pero sin push. */
const hasFirebase = (): boolean => getApps().length > 0

const requestPermission = async (): Promise<boolean> => {
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  return (await Notifications.requestPermissionsAsync()).granted
}

/** Pide permiso y liga este dispositivo a la sesión actual. Requiere sesión iniciada. */
export const registerPushDevice = async (): Promise<void> => {
  if (!Device.isDevice || !hasFirebase()) return
  if (Platform.OS === 'android') {
    // El canal debe existir antes de pedir permiso en Android 13+
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Incidencias',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    })
  }
  if (!(await requestPermission())) return

  const messaging = getMessaging()
  if (!isDeviceRegisteredForRemoteMessages(messaging)) {
    await registerDeviceForRemoteMessages(messaging)
  }
  await getApiClient().notifications.registerPushToken(await getToken(messaging))
}

/** Solo se acepta un ID de incidencia: un aviso no puede abrir una ruta arbitraria. */
const openIncident = (response: Notifications.NotificationResponse): void => {
  const id = response.notification.request.content.data?.['incidentId']
  if (typeof id === 'string' && /^[a-f\d]{24}$/.test(id)) {
    router.push({ pathname: '/(app)/incidents/[id]', params: { id } })
  }
}

export const setupNotificationListeners = (): (() => void) => {
  const received = Notifications.addNotificationReceivedListener(() => {
    void queryClient.invalidateQueries()
  })
  const opened = Notifications.addNotificationResponseReceivedListener(openIncident)
  const stopTokenRefresh = hasFirebase()
    ? onTokenRefresh(getMessaging(), (token) => {
        if (!useAuthStore.getState().isAuthenticated) return
        getApiClient()
          .notifications.registerPushToken(token)
          .catch(() => console.warn('No se ha podido actualizar el registro de avisos'))
      })
    : undefined
  return () => {
    received.remove()
    opened.remove()
    stopTokenRefresh?.()
  }
}
