import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient, type CaixAlertasApiClient } from '@caixalertas/api-client'
import type {
  ApiResponse,
  CreateIncidentDto,
  IncidentDetail,
  IncidentFilters,
} from '@caixalertas/types'

const KEYS = {
  all: ['incidents'] as const,
  list: (filters?: IncidentFilters) => ['incidents', 'list', filters] as const,
  detail: (id: string) => ['incidents', 'detail', id] as const,
}

/** Todos deben ver lo mismo: se refresca solo mientras la pantalla está abierta. */
const REFRESH_MS = 15_000

export const useIncidents = (filters?: IncidentFilters) =>
  useQuery({
    queryKey: KEYS.list(filters),
    queryFn: () => getApiClient().incidents.list(filters),
    select: (res) => res.data,
    refetchInterval: REFRESH_MS,
  })

export const useIncident = (id: string) =>
  useQuery({
    queryKey: KEYS.detail(id),
    queryFn: () => getApiClient().incidents.getById(id),
    select: (res) => res.data,
    enabled: !!id,
    refetchInterval: REFRESH_MS,
  })

export const useCreateIncident = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dto: CreateIncidentDto) => getApiClient().incidents.create(dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.all }),
  })
}

export type IncidentRequest = (
  api: CaixAlertasApiClient['incidents'],
) => Promise<ApiResponse<IncidentDetail>>

/** Ejecuta cualquier acción sobre una incidencia. La respuesta ya trae la ficha actualizada. */
export const useIncidentAction = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: IncidentRequest) => request(getApiClient().incidents),
    onSuccess: async (response) => {
      queryClient.setQueryData(KEYS.detail(id), response)
      await queryClient.invalidateQueries({ queryKey: ['incidents', 'list'] })
    },
    // Suele ser que otra persona se ha adelantado: se muestra el estado real
    onError: () => queryClient.invalidateQueries({ queryKey: KEYS.detail(id) }),
  })
}
