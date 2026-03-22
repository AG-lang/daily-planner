export const API_ERROR_EVENT = 'planner:api-error'

const FALLBACK_ERROR_MESSAGE = '请求失败，请稍后再试'
const NETWORK_ERROR_MESSAGE = '无法连接到本地服务，请确认应用后端已启动'

function emitApiError(message) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(API_ERROR_EVENT, { detail: message }))
}

function getErrorMessage(payload) {
  if (!payload) return FALLBACK_ERROR_MESSAGE
  if (typeof payload === 'string' && payload.trim()) return payload
  if (typeof payload?.error === 'string' && payload.error.trim()) return payload.error
  if (typeof payload?.message === 'string' && payload.message.trim()) return payload.message
  return FALLBACK_ERROR_MESSAGE
}

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || ''

  if (contentType.includes('application/json')) {
    return response.json().catch(() => null)
  }

  return response.text().catch(() => '')
}

export async function request(url, options = {}) {
  let response

  try {
    response = await fetch(url, options)
  } catch {
    emitApiError(NETWORK_ERROR_MESSAGE)
    throw new Error(NETWORK_ERROR_MESSAGE)
  }

  const payload = await parseResponse(response)

  if (!response.ok) {
    const message = getErrorMessage(payload)
    const error = new Error(message)
    error.status = response.status
    error.payload = payload
    emitApiError(message)
    throw error
  }

  return payload
}

function withJsonBody(method, url, body) {
  const hasBody = body !== undefined

  return request(url, {
    method,
    headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
    body: hasBody ? JSON.stringify(body) : undefined,
  })
}

export const get = (url) => request(url)
export const post = (url, body) => withJsonBody('POST', url, body)
export const put = (url, body) => withJsonBody('PUT', url, body)
export const patch = (url, body) => withJsonBody('PATCH', url, body)
export const del = (url) => request(url, { method: 'DELETE' })
