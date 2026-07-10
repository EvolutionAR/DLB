const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const REQUEST_TIMEOUT = 10_000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      signal: options.signal || controller.signal
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('请求超时，请稍后重试');
    throw new Error('网络连接失败，请检查网络后重试');
  } finally {
    window.clearTimeout(timeout);
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '请求失败' }));
    throw new Error(error.message || '请求失败');
  }

  if (response.status === 204) return null;
  return response.json().catch(() => {
    throw new Error('服务返回了无效数据');
  });
}

export const api = {
  login: (phone, code) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, code })
    }),
  register: (phone, code, nickname) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ phone, code, nickname })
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
