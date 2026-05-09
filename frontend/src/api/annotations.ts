import { apiClient } from './client'
import type { Annotation, ApiResponse, BatchResult } from '../types'

export async function listAnnotations(itemId: number): Promise<ApiResponse<Annotation[]>> {
  return apiClient.get(`/items/${itemId}/annotations`)
}

export async function createAnnotation(
  itemId: number,
  data: {
    label_id: number
    annotation_type: string
    shape_data: unknown
  }
): Promise<ApiResponse<Annotation>> {
  return apiClient.post(`/items/${itemId}/annotations`, data)
}

export async function batchAnnotations(
  itemId: number,
  annotations: Array<{
    label_id: number
    annotation_type: string
    shape_data: unknown
  }>
): Promise<ApiResponse<BatchResult>> {
  return apiClient.post(`/items/${itemId}/annotations/batch`, { annotations })
}

export async function deleteAnnotation(
  annotationId: number
): Promise<ApiResponse<{ deleted: boolean; id: number }>> {
  return apiClient.delete(`/annotations/${annotationId}`)
}
