import { apiClient } from './client'
import type { Dataset, PaginatedResponse, ApiResponse, ProgressData } from '../types'

export async function listDatasets(params?: {
  page?: number
  page_size?: number
  data_type?: string
  status?: string
}): Promise<PaginatedResponse<Dataset>> {
  const searchParams = new URLSearchParams()
  if (params?.page) searchParams.set('page', String(params.page))
  if (params?.page_size) searchParams.set('page_size', String(params.page_size))
  if (params?.data_type) searchParams.set('data_type', params.data_type)
  if (params?.status) searchParams.set('status', params.status)
  const qs = searchParams.toString()
  return apiClient.get(`/datasets${qs ? `?${qs}` : ''}`)
}

export async function getDataset(id: number): Promise<ApiResponse<Dataset>> {
  return apiClient.get(`/datasets/${id}`)
}

export async function createDataset(data: {
  name: string
  description?: string
  data_type: 'image' | 'text'
}): Promise<ApiResponse<Dataset>> {
  return apiClient.post('/datasets', data)
}

export async function getProgress(id: number): Promise<ApiResponse<ProgressData>> {
  return apiClient.get(`/datasets/${id}/progress`)
}
