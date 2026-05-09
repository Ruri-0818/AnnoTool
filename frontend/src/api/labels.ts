import { apiClient } from './client'
import type { Label, ApiResponse } from '../types'

export async function listLabels(datasetId: number): Promise<ApiResponse<Label[]>> {
  return apiClient.get(`/datasets/${datasetId}/labels`)
}

export async function createLabel(
  datasetId: number,
  data: { name: string; color: string; description: string; sort_order?: number }
): Promise<ApiResponse<Label>> {
  return apiClient.post(`/datasets/${datasetId}/labels`, data)
}

export async function updateLabel(
  datasetId: number,
  labelId: number,
  data: { name?: string; color?: string; description?: string; sort_order?: number }
): Promise<ApiResponse<Label>> {
  return apiClient.put(`/datasets/${datasetId}/labels/${labelId}`, data)
}

export async function deleteLabel(
  datasetId: number,
  labelId: number
): Promise<ApiResponse<{ deleted: boolean; id: number }>> {
  return apiClient.delete(`/datasets/${datasetId}/labels/${labelId}`)
}
