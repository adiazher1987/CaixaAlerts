import type { AxiosInstance } from 'axios'
import type {
  AddCommentDto,
  ApiResponse,
  ChangeSeverityDto,
  CreateIncidentDto,
  Incident,
  IncidentDetail,
  IncidentFilters,
  PaginatedResult,
  ReasonDto,
  ResolveIncidentDto,
  TransferIncidentDto,
  VersionedDto,
} from '@caixalertas/types'

export const createIncidentEndpoints = (client: AxiosInstance) => {
  const post = (path: string, dto: object) =>
    client.post<ApiResponse<IncidentDetail>>(`/incidents${path}`, dto).then((r) => r.data)

  return {
    list: (filters?: IncidentFilters) =>
      client
        .get<ApiResponse<PaginatedResult<Incident>>>('/incidents', { params: filters })
        .then((r) => r.data),
    getById: (id: string) =>
      client.get<ApiResponse<IncidentDetail>>(`/incidents/${id}`).then((r) => r.data),

    create: (dto: CreateIncidentDto) => post('', dto),
    take: (id: string, dto: VersionedDto) => post(`/${id}/take`, dto),
    escalate: (id: string, dto: ReasonDto) => post(`/${id}/escalate`, dto),
    transfer: (id: string, dto: TransferIncidentDto) => post(`/${id}/transfer`, dto),
    changeSeverity: (id: string, dto: ChangeSeverityDto) => post(`/${id}/severity`, dto),
    resolve: (id: string, dto: ResolveIncidentDto) => post(`/${id}/resolve`, dto),
    reopen: (id: string, dto: ReasonDto) => post(`/${id}/reopen`, dto),
    close: (id: string, dto: VersionedDto) => post(`/${id}/close`, dto),
    addComment: (id: string, dto: AddCommentDto) => post(`/${id}/comments`, dto),
  }
}
