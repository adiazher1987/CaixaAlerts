import * as SecureStore from 'expo-secure-store'

// Cifrado por el sistema, no se copia a otros dispositivos ni a copias de seguridad.
// Accesible tras el primer desbloqueo para poder reaccionar a un aviso.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
}

export const secureStorage = {
  get: (key: string): Promise<string | null> => SecureStore.getItemAsync(key, options),
  set: (key: string, value: string): Promise<void> => SecureStore.setItemAsync(key, value, options),
  remove: (key: string): Promise<void> => SecureStore.deleteItemAsync(key, options),
}
