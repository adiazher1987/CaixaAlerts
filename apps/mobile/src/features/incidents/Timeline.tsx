import { StyleSheet, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { TimelineEvent, TimelineEventType } from '@caixalertas/types'
import { COLORS } from './theme'

const DOT: Record<TimelineEventType, string> = {
  created: COLORS.primary,
  taken: '#2b6cb0',
  escalated: '#6b46c1',
  transferred: '#0f766e',
  severity_changed: '#c05621',
  comment: '#a0aec0',
  resolved: '#2f855a',
  reopened: '#c53030',
  closed: '#4a5568',
}

const Event = ({ event }: { event: TimelineEvent }) => {
  const { t } = useTranslation('incidents')
  const { metadata = {} } = event
  // Los eventos antiguos tienen tipos que ya no existen y llevan el texto completo
  const title = t([`timeline.${event.type}`, 'timeline.other'], {
    user: event.userName,
    ...metadata,
  })
  const details = [
    metadata.rootCause && t('timeline.rootCause', { text: metadata.rootCause }),
    metadata.preventiveActions &&
      t('timeline.preventiveActions', { text: metadata.preventiveActions }),
    metadata.skippedLevels && t('timeline.skipped', { levels: metadata.skippedLevels.join(', ') }),
    metadata.notified && t('timeline.notified', { names: metadata.notified.join(', ') }),
  ].filter((line) => line !== undefined && line !== '')

  return (
    <View style={styles.event}>
      <View style={[styles.dot, { backgroundColor: DOT[event.type] ?? COLORS.border }]} />
      <View style={styles.body}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {metadata.category && (
            <Text style={styles.category}>{t(`notes.${metadata.category}`)}</Text>
          )}
        </View>
        {event.message !== '' && (
          <Text style={styles.message} selectable>
            {event.message}
          </Text>
        )}
        {details.map((line) => (
          <Text key={line} style={styles.detail}>
            {line}
          </Text>
        ))}
        <Text style={styles.date}>{new Date(event.createdAt).toLocaleString()}</Text>
      </View>
    </View>
  )
}

/** Lo más reciente, arriba. */
export const Timeline = ({ events }: { events: TimelineEvent[] }) => (
  <View style={styles.list}>
    {[...events].reverse().map((event) => (
      <Event key={event.id} event={event} />
    ))}
  </View>
)

const styles = StyleSheet.create({
  list: { gap: 18 },
  event: { flexDirection: 'row', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  body: { flex: 1, gap: 4 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  title: { color: COLORS.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  category: {
    color: COLORS.muted,
    fontSize: 12,
    backgroundColor: '#edf2f7',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  message: { color: COLORS.text, fontSize: 15, lineHeight: 21 },
  detail: { color: COLORS.muted, fontSize: 13 },
  date: { color: '#718096', fontSize: 12 },
})
