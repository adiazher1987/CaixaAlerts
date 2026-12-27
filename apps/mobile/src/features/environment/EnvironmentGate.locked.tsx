import { useEffect, type ReactNode } from 'react'
import { useAuthStore } from '../../stores/auth.store'
import { defaultEnvironment } from './environments'

/** Sustituye a `EnvironmentGate` en TST, PRE y PRO (ver metro.config.js). */
export const EnvironmentGate = ({ children }: { children: ReactNode }) => {
  const startSession = useAuthStore((state) => state.startSession)
  useEffect(() => {
    void startSession(defaultEnvironment)
  }, [startSession])
  return children
}

export const EnvironmentSwitcher = () => null
