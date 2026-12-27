import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { NoteCategory } from '@caixalertas/types'
import { useIncidentAction } from '../../hooks/useIncidents'
import { Button } from './Button'
import { OptionList } from './OptionList'
import { COLORS } from './theme'

const CATEGORIES: NoteCategory[] = ['comment', 'hypothesis', 'action', 'finding']

export const NoteComposer = ({ incidentId }: { incidentId: string }) => {
  const { t } = useTranslation('incidents')
  const [category, setCategory] = useState<NoteCategory>('comment')
  const [message, setMessage] = useState('')
  const addNote = useIncidentAction(incidentId)

  const submit = () =>
    addNote.mutate((api) => api.addComment(incidentId, { message: message.trim(), category }), {
      onSuccess: () => setMessage(''),
    })

  return (
    <View style={styles.container}>
      <OptionList
        options={CATEGORIES.map((value) => ({ value, label: t(`notes.${value}`) }))}
        value={category}
        onChange={setCategory}
      />
      <TextInput
        style={styles.input}
        value={message}
        onChangeText={setMessage}
        placeholder={t('notes.placeholder')}
        placeholderTextColor={COLORS.placeholder}
        accessibilityLabel={t('notes.title')}
        maxLength={5000}
        multiline
        textAlignVertical="top"
      />
      {addNote.error && <Text style={styles.error}>{addNote.error.message}</Text>}
      <Button
        label={t('notes.submit')}
        onPress={submit}
        disabled={message.trim() === ''}
        isLoading={addNote.isPending}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  input: {
    minHeight: 90,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: COLORS.text,
  },
  error: { color: COLORS.danger, fontSize: 14 },
})
