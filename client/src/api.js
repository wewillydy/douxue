const BASE = '/api';

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch(BASE + path, { ...options, headers });
  if (res.status === 401) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; }
  return res.json();
}

export const api = {
  // Auth
  sendCode: (phone) => request('/auth/send-code', { method: 'POST', body: JSON.stringify({ phone }) }),
  login: (phone, code) => request('/auth/login', { method: 'POST', body: JSON.stringify({ phone, code }) }),
  getMe: () => request('/auth/me'),

  // Tags
  getTags: () => request('/tags'),
  getTagsByCategory: (cat) => request('/tags/' + cat),
  getChildTags: (parentId) => request('/tags/children/' + parentId),

  // Links
  getLinks: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request('/links' + (qs ? '?' + qs : ''));
  },
  getLink: (id) => request('/links/' + id),
  addLink: (share_url, tag_ids, extra = {}) => request('/links', { method: 'POST', body: JSON.stringify({ share_url, tag_ids, ...extra }) }),
  updateLink: (id, data) => request('/links/' + id, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLink: (id) => request('/links/' + id, { method: 'DELETE' }),
  resolveLink: (id) => request('/links/' + id + '/resolve'),

  // User interactions
  toggleLike: (linkId) => request('/user/like/' + linkId, { method: 'POST' }),
  toggleFavorite: (linkId) => request('/user/favorite/' + linkId, { method: 'POST' }),
  toggleConquer: (linkId) => request('/user/conquer/' + linkId, { method: 'POST' }),
  getLinkStatus: (linkId) => request('/user/link-status/' + linkId),
  getFeed: (page = 1) => request('/user/feed?page=' + page + '&pageSize=10'),
  getLikes: (page = 1) => request('/user/likes?page=' + page),
  getFavorites: (page = 1) => request('/user/favorites?page=' + page),
  getConquered: (page = 1) => request('/user/conquered?page=' + page),
  updateSettings: (data) => request('/user/settings', { method: 'PUT', body: JSON.stringify(data) }),
};