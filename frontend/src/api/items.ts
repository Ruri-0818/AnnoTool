import { apiClient } from './client'
import type { Item, PaginatedResponse, ApiResponse, ImportResult } from '../types'

export async function listItems(
  datasetId: number,
  params?: { page?: number; page_size?: number; status?: string }
): Promise<PaginatedResponse<Item>> {
  const searchParams = new URLSearchParams()
  if (params?.page) searchParams.set('page', String(params.page))
  if (params?.page_size) searchParams.set('page_size', String(params.page_size))
  if (params?.status) searchParams.set('status', params.status)
  const qs = searchParams.toString()
  return apiClient.get(`/datasets/${datasetId}/items${qs ? `?${qs}` : ''}`)
}

export async function getItem(itemId: number): Promise<ApiResponse<Item>> {
  return apiClient.get(`/items/${itemId}`)
}

export async function importFiles(
  datasetId: number,
  files: File[]
): Promise<ApiResponse<ImportResult>> {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  return apiClient.upload(`/datasets/${datasetId}/import`, formData)
}

export function getFileUrl(itemId: number): string {
  return `/api/v1/items/${itemId}/file`
}
