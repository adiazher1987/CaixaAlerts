import mongoose, { type Document, type Model, Schema } from 'mongoose'
import bcrypt from 'bcryptjs'
import type { UserRole } from '@caixalertas/types'
import { config } from '../../config'

export interface IUserDocument extends Document {
  _id: mongoose.Types.ObjectId
  email: string
  passwordHash: string
  name: string
  phone?: string
  role: UserRole
  groupId?: mongoose.Types.ObjectId
  isActive: boolean
  loginAttempts: number
  lockedUntil?: Date
  lastLoginAt?: Date
  createdAt: Date
  updatedAt: Date
  // Métodos de instancia
  comparePassword(candidate: string): Promise<boolean>
  isLocked(): boolean
  incrementLoginAttempts(): Promise<void>
  resetLoginAttempts(): Promise<void>
}

const userSchema = new Schema<IUserDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: ['superadmin', 'responsable_cliente', 'responsable_grupo', 'responsable_guardia', 'miembro_guardia', 'readonly'],
      required: true,
      default: 'miembro_guardia',
    },
    groupId: { type: Schema.Types.ObjectId, ref: 'NodoEstructura' },
    isActive: { type: Boolean, default: true, index: true },
    loginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id']
        delete ret['_id']
        delete ret['__v']
        delete ret['passwordHash']
        ret['isLocked'] = ret['lockedUntil'] ? new Date(ret['lockedUntil'] as Date) > new Date() : false
        delete ret['loginAttempts']
        delete ret['lockedUntil']
        return ret
      },
    },
  },
)

// ── Métodos de instancia ──────────────────────────────────────────────────────
userSchema.methods['comparePassword'] = function (
  this: IUserDocument,
  candidate: string,
): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash)
}

userSchema.methods['isLocked'] = function (this: IUserDocument): boolean {
  return this.lockedUntil !== undefined && this.lockedUntil > new Date()
}

userSchema.methods['incrementLoginAttempts'] = async function (this: IUserDocument): Promise<void> {
  // Un bloqueo ya cumplido reinicia la cuenta
  if (this.lockedUntil) {
    await this.updateOne({ $unset: { lockedUntil: 1 }, $set: { loginAttempts: 1 } })
    return
  }
  // $inc es atómico: varios intentos simultáneos cuentan todos
  const updated = await UserModel.findByIdAndUpdate(
    this._id,
    { $inc: { loginAttempts: 1 } },
    { returnDocument: 'after' },
  )
  if (updated && updated.loginAttempts >= config.auth.maxLoginAttempts) {
    const lockedUntil = new Date(Date.now() + config.auth.lockDurationMinutes * 60_000)
    await updated.updateOne({ $set: { lockedUntil } })
  }
}

userSchema.methods['resetLoginAttempts'] = async function (this: IUserDocument): Promise<void> {
  await this.updateOne({
    $unset: { lockedUntil: 1 },
    $set: { loginAttempts: 0, lastLoginAt: new Date() },
  })
}

// ── Hook: hashea la contraseña antes de guardar ───────────────────────────────
userSchema.pre('save', async function () {
  if (!this.isModified('passwordHash')) return
  this.passwordHash = await bcrypt.hash(this.passwordHash, config.auth.bcryptRounds)
})

export const UserModel: Model<IUserDocument> = mongoose.model<IUserDocument>('User', userSchema)
