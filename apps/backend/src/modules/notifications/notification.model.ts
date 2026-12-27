import mongoose, { type Document, type Model, Schema } from 'mongoose'
import type { NotificationType, NotificationData } from '@caixalertas/types'

export interface INotificationDocument extends Document {
  _id: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  /** Identifica el aviso de origen: repetir su creación no lo duplica. */
  noticeId?: mongoose.Types.ObjectId
  type: NotificationType
  title: string
  body: string
  data?: NotificationData
  /** Envío al móvil. El aviso existe en el centro de notificaciones aunque el push falle. */
  push: {
    status: 'pending' | 'sent' | 'failed' | 'no_device' | 'disabled'
    attempts: number
    nextAttemptAt: Date
  }
  isRead: boolean
  readAt?: Date
  createdAt: Date
}

const notificationSchema = new Schema<INotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    noticeId: { type: Schema.Types.ObjectId },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    data: { type: Schema.Types.Mixed },
    push: {
      status: { type: String, default: 'disabled' },
      attempts: { type: Number, default: 0 },
      nextAttemptAt: { type: Date, default: Date.now },
    },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id']
        delete ret['_id']
        delete ret['__v']
        delete ret['push']
        delete ret['noticeId']
        return ret
      },
    },
  },
)

notificationSchema.index({ userId: 1, createdAt: -1 })
notificationSchema.index({ userId: 1, isRead: 1 })
notificationSchema.index(
  { noticeId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { noticeId: { $exists: true } } },
)
notificationSchema.index({ 'push.status': 1, 'push.nextAttemptAt': 1 })

export const NotificationModel: Model<INotificationDocument> =
  mongoose.model<INotificationDocument>('Notification', notificationSchema)
