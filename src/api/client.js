import axios from 'axios';

const RENDER_ORIGIN = 'https://car-guide-engine-hp7p.onrender.com';

const stripSlash = (value) => String(value || '').replace(/\/+$/, '');

/**
 * Default: same-origin `/api/v1` (Vite proxy locally, Vercel rewrites in production).
 * Set VITE_API_URL only to call Django directly from the browser (requires CORS).
 */
const getApiOrigin = () => {
  const configured = stripSlash(import.meta.env.VITE_API_URL || '');
  if (configured) return configured;

  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  if (host.endsWith('vercel.app') || host.includes('localhost') || host.includes('127.0.0.1')) {
    return host.includes('localhost') || host.includes('127.0.0.1') ? '' : RENDER_ORIGIN;
  }

  return '';
};

const API_ORIGIN = getApiOrigin();
const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api/v1` : '/api/v1';

/** Django often returns absolute media URLs on Render; serve them via the same-origin rewrite. */
export const toAppMediaUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('/media/')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.origin === RENDER_ORIGIN && parsed.pathname.startsWith('/media/')) {
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    return url;
  }
  return url;
};

const getCookie = (name) => {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
};

const client = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

let csrfTokenMemory = null;
let csrfWarm = null;

const resolveCsrfToken = async () => {
  if (csrfTokenMemory) {
    return csrfTokenMemory;
  }
  if (!csrfWarm) {
    csrfWarm = axios
      .get(`${API_BASE}/auth/csrf/`, { withCredentials: true })
      .then((res) => {
        csrfTokenMemory = res.data?.csrfToken || getCookie('csrftoken');
        return csrfTokenMemory;
      })
      .catch(() => null);
  }
  const token = await csrfWarm;
  if (token) return token;
  return getCookie('csrftoken');
};

client.interceptors.request.use(async (config) => {
  if (config.data instanceof FormData && config.headers) {
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type');
    } else {
      delete config.headers['Content-Type'];
    }
  }

  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const csrfToken = await resolveCsrfToken();
    if (csrfToken) {
      config.headers = {
        ...config.headers,
        'X-CSRFToken': csrfToken,
      };
    }
  }
  return config;
});

let csrfRetryInProgress = false;
client.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  if (error.response?.status === 403 && request && !request._csrfRetried && !csrfRetryInProgress) {
    const detail = JSON.stringify(error.response.data || '').toLowerCase();
    if (detail.includes('csrf')) {
      request._csrfRetried = true;
      csrfTokenMemory = null;
      csrfWarm = null;
      csrfRetryInProgress = true;
      try {
        const token = await resolveCsrfToken();
        if (token) {
          request.headers = { ...request.headers, 'X-CSRFToken': token };
          return client(request);
        }
      } finally {
        csrfRetryInProgress = false;
      }
    }
  }
  return Promise.reject(error);
});

export const api = {
  adminLogin: async (payload) => {
    const res = await client.post('/auth/login/', payload);
    return res.data;
  },

  adminLogout: async () => {
    const res = await client.post('/auth/logout/');
    return res.data;
  },

  getAdminSession: async () => {
    const res = await client.get('/auth/me/');
    return res.data;
  },

  getReels: async () => {
    const res = await client.get('/reels/');
    return Array.isArray(res.data) ? res.data : (res.data?.results || []);
  },

  getAdminReels: async () => {
    const res = await client.get('/reels/');
    return res.data;
  },

  createReel: async (payload) => {
    const res = await client.post('/reels/', payload);
    return res.data;
  },

  updateReel: async (id, payload) => {
    const res = await client.patch(`/reels/${id}/`, payload);
    return res.data;
  },

  deleteReel: async (id) => {
    const res = await client.delete(`/reels/${id}/`);
    return res.data;
  },
  // Portfolio
  getBrands: async () => {
    const res = await client.get('/brands/');
    return res.data;
  },

  getVehicles: async (params = {}) => {
    const res = await client.get('/vehicles/', { params });
    return res.data;
  },

  getVehicleFacets: async () => {
    const res = await client.get('/vehicles/facets/');
    return res.data;
  },

  getVehicleBySlug: async (slug) => {
    const res = await client.get(`/vehicles/${slug}/`);
    return res.data;
  },

  // Admin
  getNeedsReviewVehicles: async (params = {}) => {
    const res = await client.get('/admin/vehicles/needs-review/', { params });
    return res.data;
  },

  getAdminLeads: async (params = {}) => {
    const res = await client.get('/admin/leads/', { params });
    return res.data;
  },

  deleteAdminLead: async (id) => {
    const res = await client.delete(`/admin/leads/${id}/`);
    return res.data;
  },

  getAdminVehicles: async (params = {}) => {
    const res = await client.get('/admin/vehicles/', { params });
    return res.data;
  },

  createAdminVehicle: async (payload) => {
    const res = await client.post('/admin/vehicles/', payload);
    return res.data;
  },

  updateAdminVehicle: async (id, payload) => {
    const res = await client.patch(`/admin/vehicles/${id}/`, payload);
    return res.data;
  },

  deleteAdminVehicle: async (id) => {
    const res = await client.delete(`/admin/vehicles/${id}/`);
    return res.data;
  },

  exportLeadsCsv: async (params = {}) => {
    const res = await client.get('/admin/leads/export/', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },

  markLeadsExported: async (leadIds) => {
    const res = await client.post('/admin/leads/mark_exported/', { lead_ids: leadIds });
    return res.data;
  },

  // Blog
  getBlogCategories: async () => {
    const res = await client.get('/blog/categories/');
    return res.data;
  },

  getArticles: async (params = {}) => {
    const res = await client.get('/blog/articles/', { params });
    return res.data;
  },

  getArticleBySlug: async (slug) => {
    const res = await client.get(`/blog/articles/${slug}/`);
    return res.data;
  },

  // Calculator
  getStates: async () => {
    const res = await client.get('/calculator/states/');
    return res.data;
  },

  getEstimate: async (payload) => {
    const res = await client.post('/calculator/estimate/', payload);
    return res.data;
  },

  submitLeadAndGetBreakdown: async (payload) => {
    const res = await client.post('/calculator/lead/', payload);
    return res.data;
  },
};

export default api;
