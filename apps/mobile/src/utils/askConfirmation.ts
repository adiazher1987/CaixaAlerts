import { Alert, Platform } from 'react-native'

interface Confirmation {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
}

/** `Alert.alert` no hace nada en web: allí se usa el diálogo del navegador. */
export const askConfirmation = ({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
}: Confirmation) => {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onConfirm()
    return
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ])
}
