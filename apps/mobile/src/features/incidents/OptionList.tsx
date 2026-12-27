import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { COLORS } from './theme'

interface Props<T extends string> {
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
}

export const OptionList = <T extends string>({ options, value, onChange }: Props<T>) => (
  <View style={styles.list} accessibilityRole="radiogroup">
    {options.map((option) => {
      const checked = option.value === value
      return (
        <TouchableOpacity
          key={option.value}
          style={[styles.option, checked && styles.checked]}
          onPress={() => onChange(option.value)}
          accessibilityRole="radio"
          accessibilityState={{ checked }}
        >
          <Text style={[styles.text, checked && styles.checkedText]}>{option.label}</Text>
        </TouchableOpacity>
      )
    })}
  </View>
)

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 40,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
  },
  checked: { borderColor: COLORS.primary, backgroundColor: '#e8f0fe' },
  text: { color: COLORS.muted, fontSize: 14 },
  checkedText: { color: COLORS.primary, fontWeight: '700' },
})
