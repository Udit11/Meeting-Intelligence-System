const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8001'

export async function apiCall(endpoint: string, options?: RequestInit) {
  const url = `${API_URL}${endpoint}`
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string> || {}),
  }

  if (options?.body !== undefined && options?.body !== null) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
  }

  const response = await fetch(url, {
    ...options,
    headers,
  })

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`)
  }

  if (response.status === 204) {
    return null
  }

  const contentType = response.headers.get('content-type')
  if (contentType && contentType.includes('application/json')) {
    return response.json()
  }

  return null
}