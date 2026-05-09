const BASE_URL = '/api/v1'

class ApiClient {
  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${BASE_URL}${path}`
    const defaultHeaders: Record<string, string> = {}
    
    if (options.body && typeof options.body === 'string') {
      defaultHeaders['Content-Type'] = 'application/json'
      defaultHeaders['Accept'] = 'application/json'
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      const message = error?.error?.message || `HTTP ${response.status}`
      throw new Error(message)
    }

    // For file downloads
    if (response.headers.get('content-type')?.includes('application/json') === false && 
        response.headers.get('content-type')?.includes('text/') === false) {
      return response.blob() as unknown as T
    }

    return response.json()
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' })
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  async delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' })
  }

  async upload<T>(path: string, formData: FormData): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: formData,
    })
  }

  async download(path: string): Promise<Blob> {
    const url = `${BASE_URL}${path}`
    const response = await fetch(url)
    if (!response.ok) throw new Error('Download failed')
    return response.blob()
  }
}

export const apiClient = new ApiClient()
