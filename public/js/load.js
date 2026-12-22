const TYPES = { css: 'style', js: 'script', mjs: 'script', style: 'style', script: 'script' };
const RE_TYPE = /\.(css|js|mjs)$/i;
const _loaded = new Map();
const _preloaded = new Map();
let isPrefetchSupported;

const normalizeURL = src => new URL(src, document.baseURI).toString().replace(/#.*$/, '');

const getFileType = (src, options, type) => {
  const value = (type || options.type || new URL(src).pathname.match(RE_TYPE)?.[1] || '').toLowerCase();
  return TYPES[value] || value;
};

const cachePromise = (cache, src, start) => {
  const promise = new Promise(start);
  cache.set(src, promise);
  promise.catch(() => cache.delete(src));
  return promise;
};

function load(src, opts = {}, type) {
  if (Array.isArray(src)) return Promise.all(src.map(s => load(s, opts, type)));
  src = normalizeURL(src);
  if (_loaded.has(src)) return _loaded.get(src);

  return cachePromise(_loaded, src, (resolve, reject) => {
    type = getFileType(src, opts, type);
    if (type !== 'script' && type !== 'style') {
      throw new TypeError(`Cannot determine resource type for ${src}; specify "script" or "style".`);
    }
    const el = document.createElement(type === 'script' ? 'script' : 'link');
    const { prepend, async, attributes } = opts;
    if (attributes) Object.keys(attributes).forEach(key => el.setAttribute(key, attributes[key]));
    el.addEventListener('load', resolve, { once: true });
    el.addEventListener('error', reject, { once: true });

    if (type === 'script') {
      if (async !== undefined) el.async = async;
      el.src = src;
      (document.body || document.head).append(el);
    } else {
      el.rel = 'stylesheet';
      el.href = src;
      document.head[prepend ? 'prepend' : 'append'](el);
    }
  });
}

function preload(src, options = {}, type) {
  if (Array.isArray(src)) return Promise.all(src.map(s => preload(s, options, type)));
  src = normalizeURL(src);
  if (_loaded.has(src)) return _loaded.get(src);
  if (_preloaded.has(src)) return _preloaded.get(src);

  return cachePromise(_preloaded, src, (resolve, reject) => {
    const { prefetch, crossOrigin } = options;
    isPrefetchSupported ??= Boolean(document.createElement('link').relList?.supports?.('prefetch'));
    if (prefetch && !isPrefetchSupported) {
      fetch(src, { cache: 'force-cache', priority: 'low' })
        .then(response => {
          if (!response.ok) throw new Error(`Failed to prefetch ${src}: HTTP ${response.status}`);
          resolve();
        }).catch(reject);
    } else {
      const link = document.createElement('link');
      link.as = getFileType(src, options, type);
      link.rel = prefetch ? 'prefetch' : 'preload';
      link.href = src;
      if (crossOrigin !== undefined) link.crossOrigin = crossOrigin;
      link.addEventListener('load', resolve, { once: true });
      link.addEventListener('error', reject, { once: true });
      document.head.append(link);
    }
  });
}

const loadStyleSheet = (s, o) => load(s, o, 'style');
const loadScript = (s, o) => load(s, o, 'script');
const preloadScript = (s, o) => preload(s, o, 'script');
const preloadStyleSheet = (s, o) => preload(s, o, 'style');

export default {
  preload,
  load,
  loadScript,
  loadStyleSheet,
  preloadScript,
  preloadStyleSheet
};
