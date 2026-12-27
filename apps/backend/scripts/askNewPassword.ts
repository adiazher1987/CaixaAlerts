import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { config } from '../src/config'
import { passwordRule } from '../src/modules/users/user.validation'

const askHidden = async (question: string): Promise<string> => {
  process.stderr.write(question)
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: true })
  const answer = await prompt.question('')
  prompt.close()
  process.stderr.write('\n')
  return answer
}

/** Pide la contraseña sin mostrarla: como argumento quedaría en el historial de la consola. */
export const askNewPassword = async (): Promise<string> => {
  const password = await askHidden(`Nueva contraseña (${config.env}, mínimo 12 caracteres): `)
  if (passwordRule().required().validate(password).error) {
    throw new Error('La contraseña debe tener entre 12 y 72 caracteres')
  }
  return password
}
