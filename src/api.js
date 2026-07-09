const API_BASE = import.meta.env.VITE_API_BASE || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '请求失败' }));
    throw new Error(error.message || '请求失败');
  }

  return response.json();
}

export const api = {
  login: (phone) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone })
    }),
  categories: () => request('/categories'),
  topics: () => request('/topics'),
  rankings: () => request('/rankings'),
  notes: ({ category, search }) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (search) params.set('search', search);
    return request(`/notes?${params.toString()}`);
  },
  following: () => request('/following'),
  note: (id) => request(`/notes/${id}`),
  me: () => request('/me'),
  products: (category) => request(`/products${category ? `?category=${encodeURIComponent(category)}` : ''}`),
  addCart: (id) =>
    request(`/products/${id}/cart`, {
      method: 'POST'
    }),
  messages: () => request('/messages'),
  readMessages: () =>
    request('/messages/read', {
      method: 'PATCH'
    }),
  clearMessages: () =>
    request('/messages', {
      method: 'DELETE'
    }),
  drafts: () => request('/drafts'),
  saveDraft: (payload) =>
    request('/drafts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteDraft: (id) =>
    request(`/drafts/${id}`, {
      method: 'DELETE'
    }),
  createNote: (payload) =>
    request('/notes', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  react: (id, type) =>
    request(`/notes/${id}/reaction`, {
      method: 'PATCH',
      body: JSON.stringify({ type })
    }),
  follow: (id) =>
    request(`/users/${id}/follow`, {
      method: 'PATCH'
    }),
  comment: (id, body) =>
    request(`/notes/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body })
    })
};
