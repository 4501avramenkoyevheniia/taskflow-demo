const base = (import.meta.env.VITE_API_URL ||
 'http://localhost:8787').replace(/\/$/, '');

async function request(path, method = 'GET', data) {
  const options = { method };
  if (data !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  const response = await fetch(`${base}/api${path}`, options);
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || `HTTP ${response.status}`);
  }
  return payload.data;
}

function resource(name) {
  const path = `/${name}`;
  const item = id => `${path}/${encodeURIComponent(id)}`;
  return {
   list: (query = {}) => {
     const p = new URLSearchParams();
     for (const [key, value] of Object.entries(query)) {
       if (value !== '' && value != null) p.set(key, value);
     }
     return request(path + (p.size ? '?' + p.toString() : ''));
   },
   get: id => request(item(id)),
   create: data => request(path, 'POST', data),
   update: (id, data) => request(item(id), 'PUT', data),
   remove: id => request(item(id), 'DELETE'),
  };
}

export const projectsApi = resource('projects');
export const tasksApi = resource('tasks');

export const statisticsApi = () => request('/statistics');
