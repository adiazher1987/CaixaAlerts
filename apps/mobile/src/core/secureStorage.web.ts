// El navegador no ofrece almacenamiento seguro. Aquí no se guarda nada de la sesión:
// el refresh token vive en una cookie HttpOnly y el access token, solo en memoria.
export const secureStorage = {
  get: (_key: string): Promise<string | null> => Promise.resolve(null),
  set: (_key: string, _value: string): Promise<void> => Promise.resolve(),
  remove: (_key: string): Promise<void> => Promise.resolve(),
}
