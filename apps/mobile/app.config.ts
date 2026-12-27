import type { ExpoConfig } from 'expo/config'
import { environmentsFor, resolveTarget, type AppExtra, type AppTarget } from './config/environments.ts'
import { withXcodeEnv } from './config/withXcodeEnv.mjs'

interface Variant {
  name: string
  bundleId: string
  scheme: string
}

// Identificadores distintos: la app de desarrollo y la de PRO conviven en el mismo móvil
const VARIANTS: Record<AppTarget, Variant> = {
  dev: {
    name: 'CaixAlertas Dev',
    bundleId: 'com.nttdata.caixalertas.dev',
    scheme: 'caixalertas-dev',
  },
  tst: {
    name: 'CaixAlertas TST',
    bundleId: 'com.nttdata.caixalertas.tst',
    scheme: 'caixalertas-tst',
  },
  pre: {
    name: 'CaixAlertas PRE',
    bundleId: 'com.nttdata.caixalertas.pre',
    scheme: 'caixalertas-pre',
  },
  pro: {
    name: 'CaixAlertas',
    bundleId: 'com.nttdata.caixalertas',
    scheme: 'caixalertas',
  },
}

const BRAND_COLOR = '#003087'

export default (): ExpoConfig => {
  const env = process.env as Record<string, string | undefined>
  const target = resolveTarget(env['APP_TARGET'])
  const variant = VARIANTS[target]
  const extra: AppExtra = {
    target,
    environments: environmentsFor(target, env['APP_LOCAL_API_URL']),
  }
  // Rutas a ficheros que entrega el gestor de secretos de la compilación; nunca están en git
  const androidFirebase = env['GOOGLE_SERVICES_JSON']
  const iosFirebase = env['GOOGLE_SERVICE_INFO_PLIST']
  // Solo desarrollo puede compilar sin Firebase, y entonces no recibe push. El resto falla sin él.
  const usesFirebase = target !== 'dev' || Boolean(androidFirebase ?? iosFirebase)

  const config: ExpoConfig = {
    name: variant.name,
    slug: 'caixalertas',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: variant.scheme,
    userInterfaceStyle: 'automatic',
    ios: {
      supportsTablet: true,
      bundleIdentifier: variant.bundleId,
      config: { usesNonExemptEncryption: false },
      infoPlist: {
        // La plantilla de Expo permite http; solo hace falta en desarrollo, contra la red local
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: false,
          NSAllowsLocalNetworking: target === 'dev',
        },
      },
      ...(iosFirebase ? { googleServicesFile: iosFirebase } : {}),
    },
    android: {
      package: variant.bundleId,
      allowBackup: false,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: BRAND_COLOR,
      },
      permissions: ['android.permission.POST_NOTIFICATIONS', 'android.permission.VIBRATE'],
      blockedPermissions: [
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
      ...(androidFirebase ? { googleServicesFile: androidFirebase } : {}),
    },
    web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
    plugins: [
      'expo-router',
      'expo-font',
      'expo-localization',
      ['expo-secure-store', { configureAndroidBackup: true, faceIDPermission: false }],
      [
        'expo-splash-screen',
        { image: './assets/splash.png', resizeMode: 'contain', backgroundColor: BRAND_COLOR },
      ],
      ['expo-notifications', { icon: './assets/notification-icon.png', color: BRAND_COLOR }],
      ...(usesFirebase ? ['@react-native-firebase/app', '@react-native-firebase/messaging'] : []),
      [
        'expo-build-properties',
        {
          android: { usesCleartextTraffic: target === 'dev' },
          ios: { useFrameworks: 'dynamic' },
        },
      ],
    ],
    extra,
  }
  return withXcodeEnv(config, {
    APP_TARGET: target,
    APP_LOCAL_API_URL: target === 'dev' ? env['APP_LOCAL_API_URL'] : undefined,
  })
}
