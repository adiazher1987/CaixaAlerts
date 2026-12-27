import { useState } from 'react'
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import type { IncidentAction } from '@caixalertas/types'
import { ActionForm, type FormAction } from '../../../src/features/incidents/ActionForm'
import { Button } from '../../../src/features/incidents/Button'
import { EscalationLadder } from '../../../src/features/incidents/EscalationLadder'
import { NoteComposer } from '../../../src/features/incidents/NoteComposer'
import { COLORS, SEVERITY_COLOR, STATUS_COLOR } from '../../../src/features/incidents/theme'
import { Timeline } from '../../../src/features/incidents/Timeline'
import { useIncident, useIncidentAction } from '../../../src/hooks/useIncidents'
import { askConfirmation } from '../../../src/utils/askConfirmation'

export default function IncidentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  // La pestaña se reutiliza: la clave evita que un borrador pase de una incidencia a otra
  return <IncidentView key={id} id={id} />
}

const IncidentView = ({ id }: { id: string }) => {
  const { t } = useTranslation('incidents')
  const { data: incident, isLoading, error, refetch, isRefetching } = useIncident(id)
  const run = useIncidentAction(id)
  const [form, setForm] = useState<FormAction | null>(null)

  if (!incident) {
    return (
      <View style={styles.centered}>
        {isLoading ? (
          <ActivityIndicator size="large" color={COLORS.primary} />
        ) : (
          <Text style={styles.error}>{error?.message ?? t('common:status.error')}</Text>
        )}
      </View>
    )
  }

  const { version } = incident
  const startAction = (action: Exclude<IncidentAction, 'comment'>) => {
    if (action === 'take') {
      run.mutate((api) => api.take(id, { version }))
    } else if (action === 'close') {
      askConfirmation({
        title: t('actions.close'),
        message: t('forms.closeConfirm'),
        confirmLabel: t('actions.close'),
        cancelLabel: t('common:actions.cancel'),
        onConfirm: () => run.mutate((api) => api.close(id, { version })),
      })
    } else {
      setForm(action)
    }
  }
  const actions = incident.actions.filter((action) => action !== 'comment')
  const [guardia] = incident.escalationChain
  const hasMoved = incident.guardiaId !== incident.originGroupId
  const origin = incident.timeline[0]?.metadata?.toGuardia
  const isFinished = ['resolved', 'closed'].includes(incident.status)

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <TouchableOpacity
        style={styles.back}
        onPress={() => router.navigate('/(app)/incidents')}
        accessibilityRole="link"
      >
        <Text style={styles.backText}>‹ {t('detail.back')}</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <View style={styles.badges}>
          <Text style={[styles.badge, { backgroundColor: SEVERITY_COLOR[incident.severity] }]}>
            {t(`severity.${incident.severity}`)}
          </Text>
          <Text style={[styles.badge, { backgroundColor: STATUS_COLOR[incident.status] }]}>
            {t(`status.${incident.status}`)}
          </Text>
          {incident.slaBreached && <Text style={styles.sla}>{t('detail.slaBreached')}</Text>}
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {incident.title}
        </Text>
        {incident.application && <Text style={styles.meta}>{incident.application}</Text>}
        <Text style={styles.body} selectable>
          {incident.description}
        </Text>
        {incident.externalCallerId && (
          <Text style={styles.meta}>
            {t('detail.caller')}: {incident.externalCallerId} {incident.externalCallerPhone}
          </Text>
        )}
        <Text style={styles.meta}>
          {t('detail.sla', { date: new Date(incident.slaDeadline).toLocaleString() })}
        </Text>
      </View>

      {incident.resolutionSummary && (
        <View style={styles.card}>
          <Text style={styles.section}>{t('detail.resolution')}</Text>
          <Text style={styles.body}>{incident.resolutionSummary}</Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.section}>{t('detail.guardia')}</Text>
        <Text style={styles.guardia}>{guardia?.name}</Text>
        {hasMoved && origin && (
          <Text style={styles.meta}>{t('detail.origin', { name: origin })}</Text>
        )}
        {!isFinished && (
          <Text style={styles.body}>
            {incident.assignedToName
              ? t('detail.assigned', { name: incident.assignedToName })
              : t('detail.unassigned')}
          </Text>
        )}
        <Text style={styles.section}>{t('detail.ladder')}</Text>
        <EscalationLadder
          steps={incident.escalationChain}
          currentLevel={incident.currentEscalationLevel}
        />
      </View>

      {actions.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.section}>{t('detail.actions')}</Text>
          {run.error && (
            <Text style={styles.error} accessibilityRole="alert">
              {run.error.message}
            </Text>
          )}
          <View style={styles.actions}>
            {actions.map((action, index) => (
              <Button
                key={action}
                label={t(
                  action === 'take' && incident.assignedToId
                    ? 'actions.relieve'
                    : `actions.${action}`,
                )}
                variant={index === 0 ? 'primary' : 'secondary'}
                onPress={() => startAction(action)}
                disabled={run.isPending}
              />
            ))}
          </View>
        </View>
      )}

      {incident.actions.includes('comment') && (
        <View style={styles.card}>
          <Text style={styles.section}>{t('notes.title')}</Text>
          <NoteComposer incidentId={id} />
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.section}>{t('detail.timeline')}</Text>
        <Timeline events={incident.timeline} />
      </View>

      {form && <ActionForm action={form} incident={incident} onClose={() => setForm(null)} />}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  back: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 8, padding: 16, gap: 10 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    borderRadius: 4,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sla: {
    color: '#92400e',
    backgroundColor: '#fff3cd',
    fontSize: 12,
    fontWeight: '700',
    borderRadius: 4,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  body: { fontSize: 15, lineHeight: 22, color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.muted },
  section: { fontSize: 14, fontWeight: '700', color: COLORS.muted },
  guardia: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  error: { color: COLORS.danger, fontSize: 14 },
})
