/**
 * Crea el primer superadmin de un entorno. Si ya hay alguno, no hace nada.
 * Uso: npm run user:admin --workspace backend -- <email>
 */
import mongoose from 'mongoose'
import { config } from '../src/config'
import { UserModel } from '../src/modules/users/user.model'
import { askNewPassword } from './askNewPassword'

const main = async (): Promise<void> => {
  const email = process.argv[2]?.toLowerCase()
  if (!email?.includes('@')) throw new Error('Falta el email')

  await mongoose.connect(config.db.uri, { dbName: config.db.name })
  try {
    if (await UserModel.exists({ role: 'superadmin' })) {
      throw new Error('Ya existe un superadmin: crea el resto de usuarios desde la aplicación')
    }
    const passwordHash = await askNewPassword()
    await UserModel.create({ email, name: 'Administrador', role: 'superadmin', passwordHash })
    console.warn(`Superadmin creado en ${config.db.name}`)
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Error desconocido')
  process.exit(1)
})
