/**
 * Cambia la contraseña de un usuario y cierra todas sus sesiones.
 * Uso: npm run user:password --workspace backend -- <email>
 * La contraseña se pide por teclado: como argumento quedaría en el historial de la consola.
 */
import mongoose from 'mongoose'
import { config } from '../src/config'
import { sessionService } from '../src/modules/sessions/session.service'
import { UserModel } from '../src/modules/users/user.model'
import { askNewPassword } from './askNewPassword'

const main = async (): Promise<void> => {
  const email = process.argv[2]?.toLowerCase()
  if (!email) throw new Error('Falta el email')

  const password = await askNewPassword()

  await mongoose.connect(config.db.uri, { dbName: config.db.name })
  try {
    const user = await UserModel.findOne({ email })
    if (!user) throw new Error('No existe ese usuario')
    user.set({ passwordHash: password, loginAttempts: 0, lockedUntil: undefined })
    await user.save()
    await sessionService.revokeAllForUser(user.id)
    console.warn('Contraseña actualizada y sesiones cerradas')
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Error desconocido')
  process.exit(1)
})
