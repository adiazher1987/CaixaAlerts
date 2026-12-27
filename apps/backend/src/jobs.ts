import { IncidentService } from './modules/incidents/incident.service'
import { NotificationService } from './modules/notifications/notification.service'
import { sessionService } from './modules/sessions/session.service'
import { logger } from './utils/logger'

/** Tareas periódicas. Son seguras con varias instancias a la vez. */
export const startJobs = (): (() => void) => {
  const notifications = new NotificationService(sessionService)
  const incidents = new IncidentService(notifications)

  const every = (ms: number, name: string, job: () => Promise<void>) =>
    setInterval(() => {
      job().catch((error: unknown) => logger.error(`Tarea ${name}`, { message: String(error) }))
    }, ms)

  const timers = [
    every(15_000, 'avisos', async () => {
      await incidents.dispatchPendingNotices()
      await notifications.deliverPending()
    }),
    every(60_000, 'sla', () => incidents.markSlaBreaches()),
  ]
  return () => timers.forEach(clearInterval)
}
