import { useState } from 'react'
import {
  View,
  FlatList,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../../src/stores/auth.store'
import { useIncidents } from '../../../src/hooks/useIncidents'
import { SEVERITY_COLOR, STATUS_COLOR } from '../../../src/features/incidents/theme'
import { ACTIVE_STATUSES, type Incident, type IncidentFilters } from '@caixalertas/types'

type Tab = 'mine' | 'active' | 'all'

const FILTERS: Record<Tab, IncidentFilters> = {
  mine: { mine: true, status: ACTIVE_STATUSES, limit: 100 },
  active: { status: ACTIVE_STATUSES, limit: 100 },
  all: { limit: 100 },
}

export default function IncidentsScreen() {
  const { t } = useTranslation('incidents')
  const canCreate = useAuthStore((state) => state.user?.role !== 'readonly')
  const [tab, setTab] = useState<Tab>('active')
  const { data, isLoading, refetch, isRefetching } = useIncidents(FILTERS[tab])

  const renderItem = ({ item }: { item: Incident }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/(app)/incidents/${item.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Incidencia ${item.severity}: ${item.title}`}
      accessibilityHint="Toca para ver los detalles"
    >
      <View style={styles.cardHeader}>
        <View style={[styles.severityBadge, { backgroundColor: SEVERITY_COLOR[item.severity] }]}>
          <Text style={styles.severityText}>{item.severity}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLOR[item.status] }]}>
          <Text style={styles.statusText}>{t(`status.${item.status}`)}</Text>
        </View>
        {item.slaBreached && (
          <View style={styles.slaBreach}>
            <Text style={styles.slaBreachText}>SLA ⚠️</Text>
          </View>
        )}
      </View>

      <Text style={styles.cardTitle} numberOfLines={2}>
        {item.title}
      </Text>

      {item.application && <Text style={styles.cardApp}>{item.application}</Text>}

      {item.escalationChain[0] && (
        <Text style={styles.cardApp}>
          {item.escalationChain[0].name} ·{' '}
          {t('ladder.level', { level: item.currentEscalationLevel })}
          {item.assignedToName ? ` · ${item.assignedToName}` : ''}
        </Text>
      )}

      <Text style={styles.cardDate}>{new Date(item.createdAt).toLocaleString()}</Text>
    </TouchableOpacity>
  )

  return (
    <View style={styles.container}>
      <View style={styles.filterRow} accessibilityRole="tablist">
        {(['mine', 'active', 'all'] as const).map((item) => {
          const selected = item === tab
          return (
            <TouchableOpacity
              key={item}
              style={[styles.filterTab, selected && styles.filterTabActive]}
              onPress={() => setTab(item)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.filterTabText, selected && styles.filterTabTextActive]}>
                {t(`list.${item}`)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {isLoading ? (
        <ActivityIndicator style={styles.loader} size="large" color="#003087" />
      ) : (
        <FlatList
          data={data?.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
          }
          contentContainerStyle={data?.data.length === 0 ? styles.emptyContainer : styles.list}
          ListEmptyComponent={
            <Text style={styles.empty} accessibilityRole="text">
              {t('list.empty')}
            </Text>
          }
        />
      )}

      {canCreate && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push('/(app)/incidents/create')}
          accessibilityRole="button"
          accessibilityLabel={t('create.title')}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  filterTab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  filterTabActive: { borderBottomWidth: 2, borderBottomColor: '#003087' },
  filterTabText: { fontSize: 14, color: '#666' },
  filterTabTextActive: { color: '#003087', fontWeight: '600' },
  loader: { flex: 1 },
  list: { padding: 16, gap: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  empty: { fontSize: 16, color: '#999', textAlign: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    gap: 8,
  },
  cardHeader: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  severityBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  severityText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  statusText: { color: '#fff', fontSize: 12 },
  slaBreach: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: '#fff3cd',
    borderWidth: 1,
    borderColor: '#d69e2e',
  },
  slaBreachText: { fontSize: 12, color: '#92400e' },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#1a202c' },
  cardApp: { fontSize: 13, color: '#666' },
  cardDate: { fontSize: 12, color: '#999' },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#003087',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  fabText: { color: '#fff', fontSize: 28, lineHeight: 30 },
})
