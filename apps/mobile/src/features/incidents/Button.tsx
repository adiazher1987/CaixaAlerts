import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native'
import { COLORS } from './theme'

interface Props {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary'
  disabled?: boolean
  isLoading?: boolean
}

export const Button = ({ label, onPress, variant = 'primary', disabled, isLoading }: Props) => {
  const isPrimary = variant === 'primary'
  const isDisabled = Boolean(disabled) || Boolean(isLoading)
  return (
    <TouchableOpacity
      style={[styles.button, isPrimary && styles.primary, isDisabled && styles.disabled]}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: Boolean(isLoading) }}
    >
      {isLoading ? (
        <ActivityIndicator color={isPrimary ? '#fff' : COLORS.primary} />
      ) : (
        <Text style={[styles.label, isPrimary && styles.primaryLabel]}>{label}</Text>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: '#fff',
  },
  primary: { backgroundColor: COLORS.primary },
  disabled: { opacity: 0.5 },
  label: { color: COLORS.primary, fontSize: 16, fontWeight: '600' },
  primaryLabel: { color: '#fff' },
})
