import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { getLocales } from 'expo-localization'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { I18nextProvider } from 'react-i18next'
import { initI18n } from '@caixalertas/i18n'
import { queryClient } from '../src/core/queryClient'
import { EnvironmentGate } from '../src/features/environment/EnvironmentGate'
import { setupNotificationListeners } from '../src/services/notifications.service'
import { useAuthStore } from '../src/stores/auth.store'

const i18n = initI18n(getLocales()[0]?.languageCode ?? 'es')

const Navigation = () => {
  const isLoading = useAuthStore((state) => state.isLoading)
  if (isLoading) return null
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(app)" />
    </Stack>
  )
}

export default function RootLayout() {
  useEffect(() => {
    void SplashScreen.hideAsync()
    return setupNotificationListeners()
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <EnvironmentGate>
          <Navigation />
        </EnvironmentGate>
      </I18nextProvider>
    </QueryClientProvider>
  )
}
