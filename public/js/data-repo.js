// Universal storage wrappers to unify the APIs
window.__storageData = {};
const TTL = 30
const storageStrategies = {
  local: {
    get: (key) => localStorage.getItem(key),
    set: (key, val) => localStorage.setItem(key, val),
    remove: key => localStorage.removeItem(key)
  },
  session: {
    get: (key) => sessionStorage.getItem(key),
    set: (key, val) => sessionStorage.setItem(key, val),
    remove: key => sessionStorage.removeItem(key)
  },
  cookie: {
    get: (key) => {
      const match = document.cookie.match(new RegExp('(^| )' + key + '=([^;]+)'));
      return match ? decodeURIComponent(match[2]) : null;
    },
    set: (key, val, ttlMinutes) => {
      const expires = new Date(msFromNow(ttlMinutes)).toUTCString();
      document.cookie = `${key}=${encodeURIComponent(val)}; expires=${expires}; path=/; SameSite=Strict`;
    },
    remove: key => document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Strict`
  },
  variable: {
    get: (key) => window.__storageData[key],
    set: (key, val) => window.__storageData[key] = val,
    remove: key => delete window.__storageData[key]
  }
};

const msFromNow = mins => Date.now() + mins * 60 * 1000;

// The Repository Factory
export function createDataRepository(type = 'session') {
  const store = storageStrategies[type];
  if (!store) {
    throw new Error(`Unsupported storage type: ${type}. Use 'local', 'session', 'variable' or 'cookie'.`);
  }
  const pendingFetches = new Map();

  function readCached(key, allowExpired = false ) {
    try {
      const cachedString = store.get(key);
      if (!cachedString) return null

      const cached = JSON.parse(cachedString);
      const isExpired = Date.now() > cached.expiry;
      if (isExpired && !allowExpired) return null;

      return { data: cached.data, expired: isExpired, expiry: cached.expiry };
    } catch (err) {
      console.warn(`${type} storage read failed:`, err);
      return null;
    }
  }

  function writeCached(key, value, ttlMinutes) {
    try {
      const cacheObject = { data: value, expiry: msFromNow(ttlMinutes) };

      store.set(key, JSON.stringify(cacheObject), ttlMinutes);
    } catch (err) {
      console.warn(`${type} storage write failed:`, err);
    }
  }

  async function fetchAndCache(key, url, ttlMinutes) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const freshData = await response.json();
    if ( freshData ) writeCached(key, freshData, ttlMinutes);

    return freshData;
  }

  function fetchAndCacheOnce(key, url, ttlMinutes) {
    const pendingKey = `${key}:${url}`;
    if ( !pendingFetches.has(pendingKey) ) {
      pendingFetches.set( 
        pendingKey, 
        fetchAndCache(key, url, ttlMinutes).finally(() => pendingFetches.delete(pendingKey))
      );
    }

    return pendingFetches.get(pendingKey);
  }

  function getUrlWithParams(url, params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return queryString ? `${url}${url.includes('?') ? '&' : '?'}${queryString}` : url;
  }

  return {
    set: (key, value, ttlMinutes = TTL) => writeCached(key, value, ttlMinutes),
    get: (key, includeExpired) => readCached(key, includeExpired)?.data,
    getExpiry: key => readCached(key, true)?.expiry || 0,
    getRemote: async (key, url, ttlMinutes = TTL) => {
      const cached = readCached(key);
      if ( cached ) return cached.data;
      if ( url ) return await fetchAndCache(key, url, ttlMinutes);
      return null;
    },
    remove: key => store.remove(key),
    setRemote: async (url, key, obj = {}, ttlMinutes = TTL) => fetchAndCache(key, getUrlWithParams(url, obj), ttlMinutes),
    getOptimistic: async (key, url, onRefresh, ttlMinutes = TTL) => {
      const cached = readCached(key, true);
      if ( cached ) {
        fetchAndCacheOnce(key, url, ttlMinutes)
          .then( freshData => typeof onRefresh !== 'function' ? null : onRefresh(freshData, cached) )
          .catch( err => console.warn("Optimistic refresh failed:", err) );
        return cached.data;
      }
      return await fetchAndCacheOnce(key, url, ttlMinutes);
    }
  };
}
