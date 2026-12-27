import type { MongoMemoryServer } from 'mongodb-memory-server'

export default async function globalTeardown(): Promise<void> {
  await (globalThis as { testMongoServer?: MongoMemoryServer }).testMongoServer?.stop()
}
