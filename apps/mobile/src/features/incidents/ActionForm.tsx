import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useTranslation } from 'react-i18next'
import type { IncidentDetail, IncidentSeverity } from '@caixalertas/types'
import { useEstructura } from '../../hooks/useEstructura'
import { useIncidentAction, type IncidentRequest } from '../../hooks/useIncidents'
import { Button } from './Button'
import { OptionList } from './OptionList'
import { COLORS } from './theme'

/** Acciones que piden datos. `take` y `close` se ejecutan sin formulario. */
export type FormAction = 'escalate' | 'transfer' | 'change_severity' | 'resolve' | 'reopen'

const SEVERITIES: IncidentSeverity[] = ['P1', 'P2', 'P3', 'P4']

interface Props {
  action: FormAction
  incident: IncidentDetail
  onClose: () => void
}

export const ActionForm = ({ action, incident, onClose }: Props) => {
  const { t } = useTranslation('incidents')
  const { data: nodos = [], isLoading: isLoadingNodos } = useEstructura()
  const run = useIncidentAction(incident.id)
  // La versión que se veía al abrir: si otro se adelanta, el servidor lo rechaza
  const [version] = useState(incident.version)
  const [text, setText] = useState('')
  const [rootCause, setRootCause] = useState('')
  const [preventiveActions, setPreventiveActions] = useState('')
  const [guardiaId, setGuardiaId] = useState<string | null>(null)
  const [severity, setSeverity] = useState<IncidentSeverity>(incident.severity)
  const [error, setError] = useState<string | null>(null)

  const isResolve = action === 'resolve'
  const minLength = isResolve ? 10 : 5
  const next = incident.escalationChain.find(
    (step) => step.level > incident.currentEscalationLevel && step.people.length > 0,
  )
  const guardias = nodos.filter(
    (nodo) =>
      nodo.tipo === 'guardia' &&
      nodo.id !== incident.guardiaId &&
      (nodo.miembros?.length || nodo.responsables?.length),
  )
  const parentName = (parentId?: string) => nodos.find((nodo) => nodo.id === parentId)?.nombre

  const validate = (): string | null => {
    if (action === 'transfer' && !guardiaId) return t('forms.chooseGuardia')
    if (action === 'change_severity' && severity === incident.severity) {
      return t('forms.chooseSeverity')
    }
    return text.trim().length < minLength ? t('forms.minLength', { count: minLength }) : null
  }

  const buildRequest = (): IncidentRequest => {
    const { id } = incident
    const dto = { version, reason: text.trim() }
    switch (action) {
      case 'escalate':
        return (api) => api.escalate(id, dto)
      case 'transfer':
        return (api) => api.transfer(id, { ...dto, guardiaId: guardiaId ?? '' })
      case 'change_severity':
        return (api) => api.changeSeverity(id, { ...dto, severity })
      case 'reopen':
        return (api) => api.reopen(id, dto)
      case 'resolve':
        return (api) =>
          api.resolve(id, {
            version,
            resolutionSummary: text.trim(),
            ...(rootCause.trim() ? { rootCause: rootCause.trim() } : {}),
            ...(preventiveActions.trim() ? { preventiveActions: preventiveActions.trim() } : {}),
          })
    }
  }

  const submit = () => {
    const problem = validate()
    setError(problem)
    if (!problem) run.mutate(buildRequest(), { onSuccess: onClose })
  }

  const field = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    maxLength: number,
    placeholder?: string,
  ) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.placeholder}
        accessibilityLabel={label}
        maxLength={maxLength}
        multiline
        textAlignVertical="top"
      />
    </>
  )

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title} accessibilityRole="header">
              {t(`actions.${action}`)}
            </Text>

            {action === 'escalate' && next && (
              <Text style={styles.help}>
                {t('forms.escalate', {
                  level: next.level,
                  name: next.name,
                  people: next.people.map(({ name }) => name).join(', '),
                })}
              </Text>
            )}
            {action === 'transfer' && (
              <>
                <Text style={styles.help}>{t('forms.transfer')}</Text>
                <Text style={styles.label}>{t('forms.guardia')}</Text>
                {!isLoadingNodos && guardias.length === 0 && (
                  <Text style={styles.help}>{t('forms.noGuardias')}</Text>
                )}
                <OptionList
                  options={guardias.map((nodo) => ({
                    value: nodo.id,
                    label: [parentName(nodo.parentId), nodo.nombre].filter(Boolean).join(' › '),
                  }))}
                  value={guardiaId}
                  onChange={setGuardiaId}
                />
              </>
            )}
            {action === 'change_severity' && (
              <>
                <Text style={styles.label}>{t('forms.severity')}</Text>
                <OptionList
                  options={SEVERITIES.map((value) => ({ value, label: t(`severity.${value}`) }))}
                  value={severity}
                  onChange={setSeverity}
                />
              </>
            )}

            {field(
              t(isResolve ? 'forms.summary' : 'forms.reason'),
              text,
              setText,
              isResolve ? 2000 : 500,
              t(isResolve ? 'forms.summaryPlaceholder' : 'forms.reasonPlaceholder'),
            )}
            {isResolve && field(t('forms.rootCause'), rootCause, setRootCause, 1000)}
            {isResolve &&
              field(t('forms.preventiveActions'), preventiveActions, setPreventiveActions, 1000)}

            {(error ?? run.error) && (
              <Text style={styles.error} accessibilityRole="alert">
                {error ?? run.error?.message}
              </Text>
            )}
            <View style={styles.buttons}>
              <Button label={t('common:actions.cancel')} variant="secondary" onPress={onClose} />
              <Button label={t(`actions.${action}`)} onPress={submit} isLoading={run.isPending} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  card: {
    width: '100%',
    maxWidth: 720,
    maxHeight: '90%',
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  content: { padding: 20, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  help: { color: COLORS.muted, fontSize: 14, lineHeight: 20 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  input: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: COLORS.text,
  },
  error: { color: COLORS.danger, fontSize: 14 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 },
})
