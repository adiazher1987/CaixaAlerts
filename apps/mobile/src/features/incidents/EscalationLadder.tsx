import { StyleSheet, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { EscalationStepWithPeople } from '@caixalertas/types'
import { COLORS } from './theme'

interface Props {
  steps: EscalationStepWithPeople[]
  currentLevel: number
}

export const EscalationLadder = ({ steps, currentLevel }: Props) => {
  const { t } = useTranslation('incidents')
  return (
    <View>
      {steps.map((step) => {
        const isCurrent = step.level === currentLevel
        const isReached = step.level < currentLevel && step.people.length > 0
        return (
          <View key={step.level} style={[styles.step, isCurrent && styles.current]}>
            <View style={[styles.number, (isCurrent || isReached) && styles.numberActive]}>
              <Text
                style={[styles.numberText, (isCurrent || isReached) && styles.numberTextActive]}
              >
                {step.level}
              </Text>
            </View>
            <View style={styles.body}>
              <Text style={styles.name}>
                {step.name} · {t(`ladder.${step.group}`)}
              </Text>
              <Text style={styles.people}>
                {step.people.map(({ name }) => name).join(', ') || t('ladder.noPeople')}
              </Text>
            </View>
            {(isCurrent || isReached) && (
              <Text style={[styles.tag, isCurrent && styles.tagCurrent]}>
                {t(isCurrent ? 'ladder.current' : 'ladder.reached')}
              </Text>
            )}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 8 },
  current: { backgroundColor: '#e8f0fe' },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  numberText: { color: COLORS.muted, fontWeight: '700' },
  numberTextActive: { color: '#fff' },
  body: { flex: 1, gap: 2 },
  name: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  people: { color: COLORS.muted, fontSize: 13 },
  tag: { color: COLORS.muted, fontSize: 12 },
  tagCurrent: { color: COLORS.primary, fontWeight: '700' },
})
