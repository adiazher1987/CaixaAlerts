import mongoose, { Schema, type Types } from 'mongoose'

export interface ISession {
  userId: Types.ObjectId
  /** SHA-256 del refresh token vigente. El token en claro nunca se guarda. */
  tokenHash: string
  previousTokenHash?: string
  rotatedAt: Date
  /** Token push del dispositivo: al terminar la sesión deja de recibir avisos. */
  pushToken?: string
  expiresAt: Date
  absoluteExpiresAt: Date
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true },
    previousTokenHash: { type: String },
    rotatedAt: { type: Date, required: true },
    pushToken: { type: String, index: true, sparse: true },
    // MongoDB borra la sesión al caducar
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    absoluteExpiresAt: { type: Date, required: true },
  },
  { timestamps: true },
)

export const SessionModel = mongoose.model<ISession>('Session', sessionSchema)
