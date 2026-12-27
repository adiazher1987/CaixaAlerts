import { MongoMemoryServer } from 'mongodb-memory-server'

/** La primera vez descarga MongoDB; aquí Jest no aplica límite de tiempo. */
export default async function globalSetup(): Promise<void> {
  const server = await MongoMemoryServer.create()
  process.env['TEST_MONGO_URI'] = server.getUri()
  Object.assign(globalThis, { testMongoServer: server })
}
