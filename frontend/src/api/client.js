const BASE_URL = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`API error ${res.status}: ${text}`)
  }
  return res.json()
}

export const api = {
  createInteraction: (payload) =>
    request('/interactions', { method: 'POST', body: JSON.stringify(payload) }),
  listInteractions: () => request('/interactions'),
  updateInteraction: (id, payload) =>
    request(`/interactions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  chat: (message) =>
    request('/chat', { method: 'POST', body: JSON.stringify({ message }) }),
}
