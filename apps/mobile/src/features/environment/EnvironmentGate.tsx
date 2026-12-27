import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { AppEnvironment } from '../../../config/environments'
import { secureStorage } from '../../core/secureStorage'
import { useAuthStore } from '../../stores/auth.store'
import { environments } from './environments'

const STORAGE_KEY = 'ca_environment'

/**
 * Selector de entorno de la app para desarrolladores.
 * Las demás variantes se compilan con `EnvironmentGate.locked`, sin esta pantalla.
 */
export const EnvironmentGate = ({ children }: { children: ReactNode }) => {
  const environment = useAuthStore((state) => state.environment)
  const startSession = useAuthStore((state) => state.startSession)
  const [isRestoring, setIsRestoring] = useState(true)

  useEffect(() => {
    const restore = async () => {
      const id = await secureStorage.get(STORAGE_KEY).catch(() => null)
      const saved = environments.find((item) => item.id === id)
      if (saved) await startSession(saved)
      setIsRestoring(false)
    }
    void restore()
  }, [startSession])

  const select = async (selected: AppEnvironment) => {
    // startSession oculta el selector al instante: no se pueden pulsar dos entornos a la vez
    await Promise.all([startSession(selected), secureStorage.set(STORAGE_KEY, selected.id)])
  }

  if (environment) return children
  if (isRestoring) return null

  return (
    <View style={styles.screen} testID="environment-selector">
      <Text style={styles.title} accessibilityRole="header">
        Elige el entorno
      </Text>
      {environments.map((item) => (
        <Pressable
          key={item.id}
          style={styles.option}
          onPress={() => void select(item)}
          accessibilityRole="button"
        >
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.url}>{item.apiUrl}</Text>
        </Pressable>
      ))}
    </View>
  )
}

/** Indica el entorno activo y permite cambiarlo. Solo se muestra sin sesión iniciada. */
export const EnvironmentSwitcher = () => {
  const environment = useAuthStore((state) => state.environment)
  const leaveEnvironment = useAuthStore((state) => state.leaveEnvironment)
  return (
    <Pressable style={styles.switcher} onPress={leaveEnvironment} accessibilityRole="button">
      <Text style={styles.switcherText}>Entorno: {environment?.name} · Cambiar</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#f5f5f5' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#003087', marginBottom: 12 },
  option: { backgroundColor: '#fff', borderRadius: 8, padding: 16, gap: 4 },
  name: { fontSize: 18, fontWeight: '600', color: '#1a202c' },
  url: { fontSize: 13, color: '#4a5568' },
  switcher: { alignItems: 'center', paddingVertical: 12, minHeight: 44 },
  switcherText: { color: '#4a5568', fontSize: 14 },
})
