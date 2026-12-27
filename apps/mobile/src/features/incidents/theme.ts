import type { IncidentSeverity, IncidentStatus } from '@caixalertas/types'

export const SEVERITY_COLOR: Record<IncidentSeverity, string> = {
  P1: '#c53030',
  P2: '#c05621',
  P3: '#975a16',
  P4: '#2f855a',
}

export const STATUS_COLOR: Record<IncidentStatus, string> = {
  open: '#c53030',
  acknowledged: '#c53030',
  in_progress: '#2b6cb0',
  escalated: '#6b46c1',
  resolved: '#2f855a',
  closed: '#4a5568',
}

export const COLORS = {
  primary: '#003087',
  text: '#1a202c',
  muted: '#4a5568',
  placeholder: '#718096',
  border: '#cbd5e0',
  background: '#f5f5f5',
  danger: '#c53030',
}
