import axios from 'axios';
import store from '@/store/store'
import { retryAtFromHeaders } from '@/utils/rateLimit';
import { withMediaBase } from '@/utils/mediaLinks';

const instance = axios.create();
let readRetryAt = 0;
const LOGOUT_URL = '/api/v1/user/logout';

// instance.defaults.baseURL = 'https://api.example.com';
// instance.defaults.baseURL = 'https://api.competency.mfu.ac.th';
instance.defaults.baseURL = process.env.VUE_APP_API_URL;
// instance.defaults.timeout = 5000;
// The session cookie also goes to an API on another local port during development.
instance.defaults.withCredentials = true;

instance.defaults.headers = {
    "Content-Type": "application/json",
}

// Add request interceptor
instance.interceptors.request.use(
    (config) => {
      if (['get', 'head'].includes(String(config.method || 'get').toLowerCase()) && Date.now() < readRetryAt) {
        const retryAfter = Math.ceil((readRetryAt - Date.now()) / 1000);
        const error = new Error('Read requests are paused until Retry-After expires.');
        error.response = { status: 429, headers: { 'retry-after': String(retryAfter) } };
        return Promise.reject(error);
      }
      // The browser adds the session cookie, which scripts cannot read. This number is not a secret:
      // it only tells the server which sign-in this tab shows.
      const sessionId = store.state.sessionId;
      if (sessionId && !config.headers["X-Session-Id"]) config.headers["X-Session-Id"] = sessionId;

      // Add language if available
      try {
        const lang = store.getters['setting/lang'];
        if (lang) config.headers.lang = lang;
      } catch (e) {
        // Ignore if store not ready
      }
      
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
);

// Add response interceptor
instance.interceptors.response.use(
    (response) => {
      response.data = withMediaBase(response.data, instance.defaults.baseURL);
      return response;
    },
    (error) => {
      if (error.response && error.response.status === 429 && error.config &&
          ['get', 'head'].includes(String(error.config.method || 'get').toLowerCase())) {
        readRetryAt = Math.max(readRetryAt, retryAtFromHeaders(error.response.headers));
      }
      // Signing out has already cleared this browser, so its own 401 needs no redirect.
      if (error.config && error.config.url === LOGOUT_URL) return Promise.reject(error);
      if (error.response && error.response.status === 403 && store.state.sessionId) {
          // Rights may have changed since sign-in: the admin layout reloads them.
          window.dispatchEvent(new window.CustomEvent('session:forbidden'));
      }
      if (error.response && error.response.status === 401) {
          const headers = error.config && error.config.headers;
          const failedSession = headers && (typeof headers.get === 'function'
            ? headers.get('X-Session-Id')
            : headers['X-Session-Id'] || headers['x-session-id']);
          let savedSession;
          try { savedSession = JSON.parse(localStorage.getItem('objs')); } catch (e) { /* Invalid sessions are cleared below. */ }
          if (savedSession && savedSession.sessionId && savedSession.sessionId !== failedSession) {
            // A late response from another tab must not erase a newer login.
            // Keep rejecting this request; never replay a write automatically.
            store.dispatch('auth/supportReload');
            return Promise.reject(error);
          }
          // Clear local storage and redirect to login on unauthorized
          const currentPath = window.location.pathname + window.location.search;
          if (currentPath.startsWith('/payment')) {
            localStorage.setItem('pendingCheckout', JSON.stringify({
              redirect: currentPath,
              reopenCart: true
            }));
          }
          localStorage.removeItem('objs');
          // main.js clears the in-memory session too, which matters when the page does not reload.
          window.dispatchEvent(new window.CustomEvent('session:expired'));
          if (window.location.pathname !== '/login') {
            const redirect = encodeURIComponent(currentPath);
            window.location.href = `/login?redirect=${redirect}`;
          }
      }
      return Promise.reject(error);
    }
);

export default {
    contact(data) {
        return instance.post('/api/v1/contact', data);
    },

    user(method, data, configs) {
        switch (method) {
            case 'exp':
                return instance.post("/api/v1/user/explorers", data);
            case 'get':
                return instance.get("/api/v1/user");
            case 'post':
                return instance.post("/api/v1/user", data);
            case 'put':
                return instance.put("/api/v1/user", data);
            case 'delete':
                return instance.delete("/api/v1/user", { data: data });
            case 'get-by-id':
                return instance.get("/api/v1/user", { params: data });
            case 'upload':
                return instance.put("/api/v1/user/upload", data, {
                    headers: { 'Content-Type': undefined }
                });
            case 'upload-cover':
                return instance.put("/api/v1/user/upload-cover", data, {
                    headers: { 'Content-Type': undefined }
                });
            default:
                break;
        }
    },

    dashboard(method, data, configs) {
        switch (method) {
            case 'stats':
                return instance.get("/api/v1/dashboard/stats");
            default:
                break;
        }
    },

    artwork(method, data, configs) {
        switch (method) {
            case 'exp':
                return instance.post("/api/v1/artwork/explore", data);
            case 'view':
                return instance.get(`/api/v1/artwork/view/${data}`);
            case 'get':
                return instance.get("/api/v1/artwork");
            case 'post':
                return instance.post("/api/v1/artwork", data);
            case 'put':
                return instance.put("/api/v1/artwork", data);
            case 'delete':
                return instance.delete("/api/v1/artwork", { data: data });
            case 'get-by-id':
                return instance.post("/api/v1/artwork/explore", { _id: data });
            case 'post-term-list':
                return instance.get("/api/v1/artwork/post-term", { params: data || {} });
            case 'post-term-decision':
                return instance.post("/api/v1/artwork/post-term/decision", data);
            case 'category':
                return instance[data.method]("/api/v1/artwork/category", data.data);
            case 'presentation':
                return instance[data.method]("/api/v1/artwork/presentation", data.data);
            case 'upload':
                return instance.put("/api/v1/artwork/upload", data, {
                    headers: { 'Content-Type': undefined }
                });
            default:
                break;
        }
    },

    order(method, data, configs) {
        switch (method) {
            case 'get':
                return instance.get("/api/v1/order");
            case 'post':
                return instance.post("/api/v1/order", data);
            case 'put':
                return instance.put("/api/v1/order", data);
            case 'delete':
                return instance.delete("/api/v1/order", { data: data });
            case 'exp':
                return instance.post("/api/v1/order/explore", data);
            case 'replace-slip':
                return instance.put("/api/v1/order/replace-slip", data, {
                    headers: { 'Content-Type': undefined }
                });
            case 'upload':
                return instance.put("/api/v1/order/upload", data, {
                    headers: { 'Content-Type': undefined }
                });
            case 'invoice':
                return instance.get(`/api/v1/order/invoice/${data}`, {
                    responseType: 'blob'
                });
            case 'certificate':
                return instance.get(`/api/v1/order/certificate/${data}`, {
                    responseType: 'blob'
                });
            default:
                break;
        }
    },


    news(method, data, configs) {
        switch (method) {
            case 'get':
                return instance.get("/api/v1/news");
            case 'view':
                return instance.get(`/api/v1/news/view/${data}`);
            case 'exp':
                return instance.post("/api/v1/news/explore", data);
            case 'post':
                return instance.post("/api/v1/news", data);
            case 'put':
                return instance.put("/api/v1/news", data);
            case 'delete':
                return instance.delete("/api/v1/news", { data: data });
            case 'upload':
                return instance.post("/api/v1/news/upload", data, {
                    headers: { 'Content-Type': undefined }
                });
            default:
                break;
        }
    },

    media(method, data) {
        return method === 'renew' ? instance.post('/api/v1/media/renew', data) : undefined;
    },

    submission(method, data, configs) {
        switch (method) {
            case 'image': {
                const [rawId, query] = String(data || '').split('?');
                const suffix = query ? `?${query}` : '';
                return instance.get(`/api/v1/submission/image/${encodeURIComponent(rawId)}${suffix}`, { responseType: 'blob' });
            }
            case 'get':
                return instance.get("/api/v1/submission", { params: data });
            case 'exp':
                return instance.post("/api/v1/submission/explore", data);
            case 'post':
                return instance.post("/api/v1/submission", data);
            case 'put':
                return instance.put("/api/v1/submission", data);
            case 'delete':
                return instance.delete("/api/v1/submission", { data: data });
            case 'upload':
                return instance.post("/api/v1/submission/upload", data, {
                    headers: { 'Content-Type': undefined }
                });
            case 'import-excel':
                return instance.post("/api/v1/submission/import-excel", data, {
                    headers: { 'Content-Type': undefined },
                    timeout: 180000
                });
            default:
                break;
        }
    },

    settings(method, service, data) {
        // service can be: message, group, status, verification, role
        const path = `/api/v1/settings/${service}`;
        switch (method) {
            case 'get':
                return instance.get(path, { params: data });
            case 'post':
                return instance.post(path, data);
            case 'put':
                return instance.put(path, data);
            case 'delete':
                return instance.delete(path, { data: data });
            case 'exp':
                return instance.post(`${path}/explore`, data);
            case 'impact':
                return instance.get(`${path}/${data.id}/impact`);
            default:
                break;
        }
    },

    categorySettings(method, data) {
        const path = '/api/v1/artwork/category';
        switch (method) {
            case 'get': return instance.get(path);
            case 'post': return instance.post(path, data);
            case 'put': return instance.put(path, data);
            case 'delete': return instance.delete(path, { data });
            case 'impact': return instance.get(`${path}/${data.id}/impact`);
            default: return undefined;
        }
    },

    roles(method, data, configs) {
        return this.settings(method, 'role', data);
    },


    members(method, data, configs) {
        switch (method) {
            case 'exp':
                return instance.post("/api/v1/user/explorers", data);
            default:
                break;
        }
    },

    organization(method, data, configs) {
        switch (method) {
            case 'explorers':
                return instance.post("/api/v1/organization/explorers", data);
            default:
                break;
        }
    },

    agencies(method, data, configs) {
        switch (method) {
            case 'explorers':
                return instance.post("/api/v1/agencies/explorers", data);
            default:
                break;
        }
    },

    department(method, data, configs) {
        switch (method) {
            case 'explorers':
                return instance.post("/api/v1/department/explorers", data);
            default:
                break;
        }
    },

    authen(method, data, configs) {
        switch (method) {
            case '2fa':
                return instance.post("/api/v1/user/auth/2fa", data);
            case '2fa-send':
                return instance.post("/api/v1/user/auth/2fa-send", data);
            case 'google-auth':
                return instance.post("/api/v1/google/auth", data);
            case 'logout':
                return instance.post(LOGOUT_URL, {}, {
                    timeout: 5000,
                    headers: { 'X-Session-Id': data.sessionId }
                });
            case 'qa-login':
                return instance.post("/api/v1/qa/login", data);
            default:
                break;
        }
    }
}
