import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../public/js/load.js', import.meta.url), 'utf8');

function fixture({ prefetchSupported = true, fetch = async () => ({ ok: true }) } = {}) {
  const appended = [];
  let supportChecks = 0;
  const parent = name => ({
    append: el => appended.push({ parent: name, position: 'append', el }),
    prepend: el => appended.push({ parent: name, position: 'prepend', el }),
  });
  const document = {
    baseURI: 'https://example.com/pages/index.html',
    head: parent('head'),
    body: parent('body'),
    createElement(tagName) {
      const el = new EventTarget();
      el.tagName = tagName;
      el.attributes = {};
      el.setAttribute = (name, value) => { el.attributes[name] = value; };
      if (tagName === 'script') el.async = true;
      if (tagName === 'link') el.relList = {
        supports: () => { supportChecks++; return prefetchSupported; },
      };
      return el;
    },
  };
  const context = { document, URL, fetch };
  runInNewContext(source.replace('export default {', 'globalThis.loader = {'), context);
  return { loader: context.loader, appended, document, supportChecks: () => supportChecks };
}

test.each([
  ['../app.js?v=1#section', 'script', undefined],
  ['../app.MJS?v=1', 'script', undefined],
  ['../app.CSS?v=1#section', 'link', 'stylesheet'],
])('infers the resource type from %s', async (src, tagName, rel) => {
  const { loader, appended } = fixture();
  const pending = loader.load(src);
  const { el } = appended[0];
  expect(el.tagName).toBe(tagName);
  expect(el.rel).toBe(rel);
  expect(el.src || el.href).toBe(new URL(src.split('#')[0], 'https://example.com/pages/index.html').href);
  el.dispatchEvent(new Event('load'));
  await pending;
});

test('array loads forward options and wait for all resources', async () => {
  const { loader, appended } = fixture();
  const pending = loader.load(['../first', '../second'], {
    type: 'JS', async: false, attributes: { nonce: 'test-nonce' },
  });
  expect(appended).toHaveLength(2);
  for (const { el } of appended) {
    expect(el.tagName).toBe('script');
    expect(el.async).toBe(false);
    expect(el.attributes.nonce).toBe('test-nonce');
    el.dispatchEvent(new Event('load'));
  }
  expect(await pending).toHaveLength(2);
});

test('equivalent URLs share one load promise while query versions stay distinct', async () => {
  const { loader, appended } = fixture();
  const pending = loader.loadScript('../app.js?v=1');
  expect(loader.load('/app.js?v=1#fragment')).toBe(pending);
  expect(loader.load('https://example.com/app.js?v=1')).toBe(pending);
  const otherVersion = loader.load('/app.js?v=2');
  expect(otherVersion).not.toBe(pending);
  expect(appended).toHaveLength(2);
  appended.forEach(({ el }) => el.dispatchEvent(new Event('load')));
  await Promise.all([pending, otherVersion]);
  expect(loader.load('/app.js?v=1')).toBe(pending);
});

test('preloading an existing load returns its pending or fulfilled promise', async () => {
  const { loader, appended } = fixture();
  const pending = loader.loadStyleSheet('../styles.css');
  expect(loader.preload('/styles.css')).toBe(pending);
  appended[0].el.dispatchEvent(new Event('load'));
  await pending;
  expect(loader.preloadStyleSheet('/styles.css')).toBe(pending);
  expect(appended).toHaveLength(1);
});

test.each(['loadScript', 'preloadScript'])('%s rejects with the error event and permits retry', async method => {
  const { loader, appended } = fixture();
  const pending = loader[method]('../app.js');
  const error = new Event('error');
  appended[0].el.dispatchEvent(error);
  await expect(pending).rejects.toBe(error);
  const retry = loader[method]('/app.js');
  expect(retry).not.toBe(pending);
  expect(appended).toHaveLength(2);
  appended[1].el.dispatchEvent(new Event('load'));
  await retry;
});

test('synchronous setup failures evict rejected promises too', async () => {
  const { loader, appended } = fixture();
  await expect(loader.load('/resource')).rejects.toThrow('specify "script" or "style"');
  const retry = loader.load('/resource', { type: 'js' });
  expect(appended[0].el.tagName).toBe('script');
  appended[0].el.dispatchEvent(new Event('load'));
  await retry;
});

test('stylesheet prepend and script async defaults are preserved', async () => {
  const { loader, appended, document } = fixture();
  const style = loader.loadStyleSheet('/styles.css', { prepend: true });
  expect(appended[0]).toMatchObject({ parent: 'head', position: 'prepend' });
  document.body = null;
  const script = loader.loadScript('/app.js');
  expect(appended[1].parent).toBe('head');
  expect(appended[1].el.async).toBe(true);
  appended.forEach(({ el }) => el.dispatchEvent(new Event('load')));
  await Promise.all([style, script]);
});

test('preload arrays use valid destinations, retain anonymous CORS, and deduplicate URLs', async () => {
  const { loader, appended } = fixture();
  const pending = loader.preload(['../styles.CSS?v=1', '../app.js?v=1'], { crossOrigin: '' });
  expect(appended.map(({ el }) => el.as)).toEqual(['style', 'script']);
  expect(appended.every(({ el }) => el.rel === 'preload' && el.crossOrigin === '')).toBe(true);
  const scriptHint = loader.preload('/app.js?v=1');
  expect(loader.preloadScript('https://example.com/app.js?v=1')).toBe(scriptHint);
  expect(appended).toHaveLength(2);
  appended.forEach(({ el }) => el.dispatchEvent(new Event('load')));
  await Promise.all([pending, scriptHint]);
});

test('a preload hint does not prevent subsequent resource execution', async () => {
  const { loader, appended } = fixture();
  const hint = loader.preloadScript('/app.js');
  appended[0].el.dispatchEvent(new Event('load'));
  await hint;
  const loaded = loader.loadScript('/app.js');
  expect(appended).toHaveLength(2);
  expect(appended[1].el.tagName).toBe('script');
  appended[1].el.dispatchEvent(new Event('load'));
  await loaded;
});

test('supported prefetch uses link hints and caches the support check', async () => {
  const { loader, appended, supportChecks } = fixture({
    fetch: () => { throw new Error('fetch should not run'); },
  });
  const pending = loader.preload(['/first.js', '/second.js'], { prefetch: true, type: 'JS' });
  expect(supportChecks()).toBe(1);
  expect(appended.every(({ el }) => el.rel === 'prefetch' && el.as === 'script')).toBe(true);
  appended.forEach(({ el }) => el.dispatchEvent(new Event('load')));
  await pending;
});

test('unsupported prefetch falls back to fetch and shares requests', async () => {
  const calls = [];
  const { loader, appended, supportChecks } = fixture({
    prefetchSupported: false,
    fetch: async (...args) => { calls.push(args); return { ok: true }; },
  });
  const pending = loader.preload('../app.js', { prefetch: true });
  expect(loader.preloadScript('/app.js', { prefetch: true })).toBe(pending);
  await pending;
  await loader.preload('/second.js', { prefetch: true });
  expect(calls).toHaveLength(2);
  expect(calls[0]).toEqual(['https://example.com/app.js', { cache: 'force-cache', priority: 'low' }]);
  expect(appended).toHaveLength(0);
  expect(supportChecks()).toBe(1);
});

test.each(['http', 'network'])('prefetch retries after a %s failure', async failure => {
  const networkError = new Error('offline');
  let attempts = 0;
  const { loader } = fixture({
    prefetchSupported: false,
    fetch: async () => {
      if (++attempts > 1) return { ok: true };
      if (failure === 'network') throw networkError;
      return { ok: false, status: 503 };
    },
  });
  const pending = loader.preload('/app.js', { prefetch: true });
  if (failure === 'network') await expect(pending).rejects.toBe(networkError);
  else await expect(pending).rejects.toThrow('HTTP 503');
  await loader.preload('/app.js', { prefetch: true });
  expect(attempts).toBe(2);
});
