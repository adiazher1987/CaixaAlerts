import os from 'node:os'
import { afterAll, beforeAll, beforeEach } from '@jest/globals'
import mongoose from 'mongoose'
import type { UserRole } from '@caixalertas/types'
import { UserModel } from '../modules/users/user.model'

export const PASSWORD = 'contraseña-de-prueba'

/** Base de datos temporal y vacía para cada test. */
export const useTestDatabase = (): void => {
  beforeAll(async () => {
    // Lo arranca test/globalSetup.ts; una base por proceso para que las suites no se pisen
    await mongoose.connect(process.env['TEST_MONGO_URI'] ?? '', {
      // El driver carga `os` con import(), que Jest no admite
      runtimeAdapters: { os },
      dbName: `test-${process.env['JEST_WORKER_ID'] ?? '1'}`,
    })
  })
  beforeEach(async () => {
    await mongoose.connection.db?.dropDatabase()
  })
  afterAll(async () => {
    await mongoose.disconnect()
  })
}

export const createUser = async (role: UserRole, name: string = role) => {
  const email = `${name}@example.com`
  const user = await UserModel.create({ email, name, role, passwordHash: PASSWORD })
  return { id: user.id, email }
}
