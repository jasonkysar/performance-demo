import { focusInside, getScrollbarWidth, isHtmlString, isPlainObject, lockScroll } from "./_utils.js?v=1780257273388";

const ROOT = () => document.body || document.documentElement;
const TRIGGER_SELECTOR = '.overlay-trigger,.Overlay-Trigger,[data-overlay-trigger],.dialog-trigger';
const CLOSE_SELECTOR = '[data-overlay-close],[data-dialog-close],.close-dialog,.btn-close';
const CONTENT_SELECTOR = ':scope > .dContent,:scope > .ks-overlay-content';
const BODY_SELECTOR = ':scope > .dBody,:scope > .ks-overlay-body';
const TITLE_SELECTOR = ':scope > .dHeader,:scope > .dTitle,:scope > [data-overlay-title]';
const FOOTER_SELECTOR = ':scope > .dFooter,:scope > .ks-overlay-footer';
const STYLE_ID = 'ks-overlay-styles';
const NUMBER_RE = /^-?(?:\d+|\d*\.\d+)$/;
const LIKELY_URL_RE = /^(?:\/(?!\/)|\.{1,2}\/|https?:\/\/|[a-z][a-z\d+.-]*:)|\.html?(?:[?#]|$)|[?&][\w-]+=/i;
const DEFAULTS = {
  target: null,
  id: null,
  title: null,
  type: 'dialog',
  side: 'right',
  content: null,
  contentHtml: null,
  contentElement: null,
  contentId: null,
  contentUrl: null,
  contentIdUrl: null,
  toggle: false,
  noEscape: false,
  noClose: false,
  closeOnOutside: true,
  scrimClose: true,
  moveContent: false,
  defaultWidth: null,
  defaultHeight: null,
  width: null,
  height: null,
  beforeShow: null,
  beforeHide: null,
  beforeLoad: null,
  afterLoad: null,
  loaderHtml: '<span class="ks-overlay-loader" aria-hidden="true"></span><span class="ks-overlay-sr-only">Loading</span>'
};

const instances = new WeakMap();
const keyedInstances = new Map();
const triggerInstances = new WeakMap();
const listenedRoots = new WeakSet();
let overlayId = 0;
let modalLocks = 0;

const firstDefined = (...values) => {
  for (let i = 0; i < values.length; i++) {
    if (values[i] !== undefined && values[i] !== null) return values[i];
  }
  return undefined;
};

const isElement = value => value instanceof Element;
const isDialog = value => isElement(value) && value.tagName === 'DIALOG';
const isLikelySelector = value => typeof value === 'string' && /^[#.[>]/.test(value.trim());
const isLikelyUrl = value => typeof value === 'string' && LIKELY_URL_RE.test(value.trim());
const toCssSize = value => value === null || value === undefined || value === '' ? '' : (typeof value === 'number' || NUMBER_RE.test(String(value).trim()) ? `${value}px` : String(value));

function toBool(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') return false;
  return normalized === '' || normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on';
}

function safeId(value = 'overlay') {
  const id = String(value).trim().replace(/^#/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '');
  return id || `overlay-${++overlayId}`;
}

function query(value, root = document) {
  if (!value || isElement(value)) return value || null;
  try {
    return root.querySelector(value) || (!isLikelySelector(value) ? document.getElementById(String(value).replace(/^#/, '')) : null);
  } catch {
    return document.getElementById(String(value).replace(/^#/, ''));
  }
}

function dataOptions(trigger) {
  const data = trigger.dataset || {};
  const href = trigger.getAttribute?.('href');
  const content = firstDefined(data.content, data.overlayContent);
  const options = {
    target: firstDefined(data.overlayTarget, data.target, href && href.charAt(0) === '#' ? href : null),
    id: firstDefined(data.overlayId, data.id),
    title: firstDefined(data.overlayTitle, data.title),
    type: firstDefined(data.overlayType, data.type),
    side: firstDefined(data.overlaySide, data.side),
    contentHtml: firstDefined(data.contentHtml, data.html),
    contentElement: firstDefined(data.contentElement, data.contentSelector, data.overlayContentElement),
    contentId: firstDefined(data.contentId, data.overlayContentId),
    contentUrl: firstDefined(data.contentUrl, data.url, data.href, href && href.charAt(0) !== '#' ? href : null),
    contentIdUrl: firstDefined(data.contentIdUrl, data.contentUrlTemplate),
    toggle: firstDefined(data.overlayToggle, data.toggle),
    noEscape: firstDefined(data.noEscape, data.overlayNoEscape),
    noClose: firstDefined(data.noClose, data.overlayNoClose),
    closeOnOutside: firstDefined(data.closeOnOutside, data.overlayCloseOnOutside),
    scrimClose: firstDefined(data.scrimClose),
    moveContent: firstDefined(data.moveContent),
    defaultWidth: firstDefined(data.defaultWidth, data.loadingWidth),
    defaultHeight: firstDefined(data.defaultHeight, data.loadingHeight),
    width: firstDefined(data.width),
    height: firstDefined(data.height),
    beforeShow: firstDefined(data.beforeShow),
    beforeHide: firstDefined(data.beforeHide),
    beforeLoad: firstDefined(data.beforeLoad),
    afterLoad: firstDefined(data.afterLoad)
  };

  if (content && !options.contentUrl && !options.contentHtml && !options.contentElement) {
    if (isLikelySelector(content)) options.contentElement = content;
    else if (isLikelyUrl(content)) options.contentUrl = content;
    else if (isHtmlString(content)) options.contentHtml = content;
    else options.content = content;
  }

  if (toBool(firstDefined(data.emptyTitle, data.noTitle), false)) options.title = '';
  return options;
}

function normalizeType(type) {
  type = String(type || DEFAULTS.type).toLowerCase();
  return type === 'panel' || type === 'sheet' ? type : 'dialog';
}

function normalizeSide(side) {
  return String(side || DEFAULTS.side).toLowerCase() === 'left' ? 'left' : 'right';
}

function normalizeOptions(...sources) {
  const raw = {};
  for (let i = 0; i < sources.length; i++) {
    const source = sources[i];
    if (!source) continue;
    if (isElement(source)) Object.assign(raw, dataOptions(source));
    else if (isPlainObject(source)) Object.assign(raw, source);
  }

  const href = firstDefined(raw.href, raw.overlayHref);
  const content = firstDefined(raw.content, raw.body);
  let target = firstDefined(raw.overlayTarget, raw.target, href && String(href).charAt(0) === '#' ? href : null);
  let contentUrl = firstDefined(raw.contentUrl, raw.url, raw.externalContent, href && String(href).charAt(0) !== '#' ? href : null);
  let contentHtml = firstDefined(raw.contentHtml, raw.html);
  let contentElement = firstDefined(raw.contentElement, raw.contentSelector, raw.sourceElement, raw.source);

  if (content !== undefined && content !== null && contentUrl === undefined && contentHtml === undefined && contentElement === undefined) {
    if (typeof content === 'string' && isLikelySelector(content)) contentElement = content;
    else if (typeof content === 'string' && isLikelyUrl(content)) contentUrl = content;
    else if (typeof content === 'string' && isHtmlString(content)) contentHtml = content;
  }

  if (!target && raw.dialog) target = raw.dialog;

  return Object.assign({}, DEFAULTS, raw, {
    target,
    id: raw.id ? safeId(raw.id) : null,
    title: firstDefined(raw.overlayTitle, raw.title, DEFAULTS.title),
    type: normalizeType(firstDefined(raw.overlayType, raw.type)),
    side: normalizeSide(firstDefined(raw.overlaySide, raw.side)),
    content,
    contentHtml,
    contentElement,
    contentId: firstDefined(raw.contentId, raw.overlayContentId),
    contentUrl,
    contentIdUrl: firstDefined(raw.contentIdUrl, raw.contentUrlTemplate),
    toggle: toBool(firstDefined(raw.overlayToggle, raw.toggle), DEFAULTS.toggle),
    noEscape: toBool(firstDefined(raw.noEscape, raw.overlayNoEscape), DEFAULTS.noEscape),
    noClose: toBool(firstDefined(raw.noClose, raw.overlayNoClose), DEFAULTS.noClose),
    closeOnOutside: toBool(firstDefined(raw.closeOnOutside, raw.overlayCloseOnOutside), DEFAULTS.closeOnOutside),
    scrimClose: toBool(raw.scrimClose, DEFAULTS.scrimClose),
    moveContent: toBool(raw.moveContent, DEFAULTS.moveContent)
  });
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .Dialog.ks-overlay[hidden]{display:none}
    .Dialog.ks-overlay{--ks-overlay-gap:.5rem;--ks-overlay-width:auto;--ks-overlay-height:auto}
    .Dialog.ks-overlay > .ks-overlay-close{position:sticky;top:.5rem;float:right;margin:.5rem .5rem -2.75rem auto;z-index:4}
    .Dialog.ks-overlay .ks-overlay-loader{display:inline-block;width:2rem;height:2rem;border:.1875rem solid currentColor;border-right-color:transparent;border-radius:50%;animation:ks-overlay-spin .75s linear infinite}
    .Dialog.ks-overlay .ks-overlay-loading{display:grid;min-height:8rem;place-items:center}
    .Dialog.ks-overlay--panel{position:fixed;inset:var(--ks-overlay-top,1rem) auto auto var(--ks-overlay-left,1rem);width:min(var(--ks-overlay-width,24rem),calc(100vw - 1rem));max-height:min(var(--ks-overlay-height,80vh),calc(100vh - var(--ks-overlay-top,1rem) - 1rem));margin:0;transform:translateY(-.375rem);--dialog-transform-start:translateY(-.375rem);--dialog-transform-end:translateY(0)}
    .Dialog.ks-overlay--panel::backdrop{background:transparent}
    .Dialog.ks-overlay--sheet.ks-overlay--left{inset:0 auto 0 0;--dialog-transform-start:translateX(-100%);--dialog-transform-end:translateX(0)}
    .Dialog.ks-overlay--sheet.ks-overlay--right{inset:0 0 0 auto;--dialog-transform-start:translateX(100%);--dialog-transform-end:translateX(0)}
    .ks-overlay-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    @keyframes ks-overlay-spin{to{transform:rotate(360deg)}}
  `;
  document.head.appendChild(style);
}

function resolveCallback(callback) {
  if (typeof callback === 'function') return callback;
  if (typeof callback !== 'string' || !callback) return null;
  return callback.split('.').reduce((scope, key) => scope?.[key], window) || null;
}

async function runCallback(callback, context, detail) {
  const fn = resolveCallback(callback);
  return fn ? fn.call(context, detail) : undefined;
}

function makeFragment(value, moveContent = false) {
  const fragment = document.createDocumentFragment();
  if (value === null || value === undefined) return fragment;

  if (value instanceof HTMLTemplateElement) {
    fragment.appendChild(value.content.cloneNode(true));
  } else if (value instanceof Node) {
    fragment.appendChild(moveContent ? value : value.cloneNode(true));
  } else if (typeof value === 'string' && isHtmlString(value)) {
    fragment.appendChild(document.createRange().createContextualFragment(value));
  } else {
    fragment.textContent = String(value);
  }
  return fragment;
}

function getContentAssetUrl(options) {
  if (!options.contentId) return null;
  const id = encodeURIComponent(options.contentId);
  const resolver = firstDefined(
    options.contentIdUrl,
    window.ah?.overlayContentUrl,
    window.Keystone?.overlayContentUrl,
    window.athome?.urls?.contentAsset,
    window.athome?.urls?.content
  );

  if (typeof resolver === 'function') return resolver(options.contentId, options);
  if (typeof resolver === 'string' && resolver) {
    return resolver.includes('{id}')
      ? resolver.replace(/\{id\}/g, id)
      : `${resolver}${resolver.includes('?') ? '&' : '?'}cid=${id}`;
  }
  return `/on/demandware.store/Sites-AtHome-Site/default/Page-Include?cid=${id}`;
}

function wrapExistingContent(dialog, closeButton) {
  let content = dialog.querySelector(CONTENT_SELECTOR);
  if (content) return content;

  content = document.createElement('div');
  content.className = 'dContent ks-overlay-content';
  const nodes = Array.from(dialog.childNodes);
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i] !== closeButton) content.appendChild(nodes[i]);
  }
  dialog.appendChild(content);
  return content;
}

function ensureParts(dialog, options) {
  let closeButton = dialog.querySelector(':scope > .ks-overlay-close,:scope > .btn-close,:scope > [data-overlay-close],:scope > [data-dialog-close]');
  const content = wrapExistingContent(dialog, closeButton);
  let title = content.querySelector(TITLE_SELECTOR);
  let body = content.querySelector(BODY_SELECTOR);
  const footer = content.querySelector(FOOTER_SELECTOR);

  if (!body) {
    body = document.createElement('div');
    body.className = 'dBody ks-overlay-body';
    content.insertBefore(body, footer || null);
  }

  if (!options.noClose && !closeButton) {
    closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'btn-close ks-overlay-close';
    closeButton.setAttribute('data-overlay-close', '');
    closeButton.setAttribute('data-dialog-close', '');
    dialog.insertBefore(closeButton, dialog.firstChild);
  }

  if (closeButton) {
    closeButton.hidden = !!options.noClose;
    closeButton.toggleAttribute('aria-hidden', !!options.noClose);
    closeButton.setAttribute('type', closeButton.getAttribute('type') || 'button');
    closeButton.setAttribute('data-overlay-close', '');
    closeButton.setAttribute('aria-controls', dialog.id);
  }

  if (!title && options.title) {
    title = document.createElement('h2');
    title.className = 'dHeader ks-overlay-title';
    title.setAttribute('data-overlay-title', '');
    content.insertBefore(title, body);
  }

  return { closeButton, content, title, body, footer };
}

function getTitleText(options, trigger, dialog, parts) {
  if (options.title !== null && options.title !== undefined) return String(options.title);
  return parts.title?.textContent?.trim()
    || dialog.getAttribute('aria-label')
    || trigger?.getAttribute('aria-label')
    || trigger?.textContent?.trim()
    || '';
}

function getInstanceKey(options, trigger) {
  if (options.id) return `id:${options.id}`;
  if (typeof options.target === 'string' && options.target) return `target:${options.target}`;
  if (options.contentId) return `content-id:${options.contentId}`;
  if (options.contentUrl) return `content-url:${options.contentUrl}`;
  if (typeof options.contentElement === 'string' && options.contentElement) return `content-element:${options.contentElement}`;
  return trigger ? null : `overlay:${++overlayId}`;
}

function registerInstance(instance, key, trigger) {
  const addKey = instanceKey => {
    if (!instanceKey) return;
    keyedInstances.set(instanceKey, instance);
    instance._keys.add(instanceKey);
  };

  instances.set(instance.el, instance);
  if (instance.el.id) addKey(`id:${instance.el.id}`);
  if (instance.el.id) addKey(`target:#${instance.el.id}`);
  addKey(key);
  if (trigger) triggerInstances.set(trigger, instance);
}

class Overlay {
  constructor(options = {}, dialog = null) {
    ensureStyles();
    this.options = normalizeOptions(options);
    this.el = dialog || document.createElement('dialog');
    this.created = !dialog;
    this.loaded = false;
    this.loading = null;
    this._keys = new Set();
    this.triggers = new Set();
    this.opener = null;
    this._modalLocked = false;
    this._open = false;
    this._raf = 0;
    this._boundClick = event => this._onClick(event);
    this._boundCancel = event => this._onCancel(event);
    this._boundClose = () => this._afterClose();
    this._boundOutside = event => this._onOutsidePointer(event);
    this._boundKeydown = event => this._onKeydown(event);
    this._boundReposition = () => this._queuePanelPosition();
    this._setupElement();
  }

  _setupElement() {
    const dialog = this.el;
    if (!dialog.id) dialog.id = this.options.id || `overlay-${++overlayId}`;
    dialog.classList.add('Dialog', 'ks-overlay');
    dialog.dataset.overlay = '';
    dialog.hidden = !dialog.open;
    dialog.tabIndex = dialog.tabIndex < 0 ? dialog.tabIndex : -1;
    if (!dialog.isConnected) ROOT().appendChild(dialog);
    this.parts = ensureParts(dialog, this.options);
    this._applyOptions();
    dialog.addEventListener('click', this._boundClick);
    dialog.addEventListener('cancel', this._boundCancel);
    dialog.addEventListener('close', this._boundClose);
  }

  _applyOptions(trigger = null) {
    const options = this.options;
    const dialog = this.el;
    const parts = this.parts = ensureParts(dialog, options);
    const type = options.type;
    const title = getTitleText(options, trigger, dialog, parts);
    const titleId = `${dialog.id}-title`;

    dialog.classList.toggle('ks-overlay--dialog', type === 'dialog');
    dialog.classList.toggle('ks-overlay--panel', type === 'panel');
    dialog.classList.toggle('ks-overlay--sheet', type === 'sheet');
    dialog.classList.toggle('sheet', type === 'sheet');
    dialog.classList.toggle('panel', type === 'panel');
    dialog.classList.toggle('ks-overlay--left', type === 'sheet' && options.side === 'left');
    dialog.classList.toggle('ks-overlay--right', type === 'sheet' && options.side !== 'left');
    dialog.dataset.overlayType = type;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', type === 'panel' ? 'false' : 'true');

    if (title) {
      if (!parts.title) {
        parts.title = document.createElement('h2');
        parts.title.className = 'dHeader ks-overlay-title';
        parts.title.setAttribute('data-overlay-title', '');
        parts.content.insertBefore(parts.title, parts.body);
      }
      parts.title.id = parts.title.id || titleId;
      parts.title.textContent = title;
      dialog.setAttribute('aria-labelledby', parts.title.id);
      dialog.removeAttribute('aria-label');
    } else {
      if (parts.title && options.title === '') parts.title.remove();
      dialog.removeAttribute('aria-labelledby');
      dialog.setAttribute('aria-label', dialog.getAttribute('aria-label') || 'Overlay');
    }

    if (parts.closeButton) {
      const closeName = title ? `Close ${title}` : 'Close overlay';
      parts.closeButton.hidden = !!options.noClose;
      parts.closeButton.toggleAttribute('aria-hidden', !!options.noClose);
      parts.closeButton.setAttribute('aria-label', closeName);
      parts.closeButton.setAttribute('aria-controls', dialog.id);
    }

    dialog.style.setProperty('--ks-overlay-width', toCssSize(options.width || options.defaultWidth) || 'auto');
    dialog.style.setProperty('--ks-overlay-height', toCssSize(options.height || options.defaultHeight) || 'auto');
  }

  _setOptions(...sources) {
    this.options = normalizeOptions(this.options, ...sources);
    this._applyOptions(sources.find(isElement));
  }

  _renderValue(value) {
    const body = this.parts.body;
    body.replaceChildren();
    body.appendChild(makeFragment(value, this.options.moveContent));
  }

  _renderStaticContent() {
    const options = this.options;
    if (options.contentElement) {
      const source = query(options.contentElement);
      if (source) this._renderValue(source instanceof HTMLTemplateElement ? source : source);
      return true;
    }
    if (options.contentHtml !== null && options.contentHtml !== undefined) {
      this.parts.body.innerHTML = options.contentHtml;
      return true;
    }
    if (options.content !== null && options.content !== undefined && !isLikelyUrl(options.content)) {
      this._renderValue(options.content);
      return true;
    }
    return false;
  }

  _setLoading(loading) {
    const { content, body } = this.parts;
    this.el.classList.toggle('is-loading', loading);
    content.setAttribute('aria-busy', loading ? 'true' : 'false');
    body.toggleAttribute('aria-busy', loading);
    body.classList.toggle('ks-overlay-loading', loading);

    if (loading) {
      if (this.options.defaultWidth) this.el.style.setProperty('--ks-overlay-width', toCssSize(this.options.defaultWidth));
      if (this.options.defaultHeight) body.style.minHeight = toCssSize(this.options.defaultHeight);
      body.innerHTML = this.options.loaderHtml;
    } else {
      body.style.minHeight = '';
      body.classList.remove('ks-overlay-loading');
    }
  }

  async _loadExternal(force = false) {
    const options = this.options;
    const url = options.contentUrl || getContentAssetUrl(options);
    if (!url || (this.loaded && !force)) return;

    const token = {};
    this.loading = token;
    if (await runCallback(options.beforeLoad, this, { overlay: this, url }) === false) {
      this._setLoading(false);
      return;
    }

    this._setLoading(true);
    try {
      const response = await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (!response.ok) throw new Error(`Overlay content request failed: ${response.status}`);
      const html = await response.text();
      if (this.loading !== token) return;
      this.parts.body.innerHTML = html;
      this.loaded = true;
      this.el.classList.add('is-loaded');
      await runCallback(options.afterLoad, this, { overlay: this, url, html });
    } catch (error) {
      this.parts.body.textContent = 'Unable to load content.';
      this.el.dispatchEvent(new CustomEvent('keystone:overlay:error', { detail: { overlay: this, error } }));
    } finally {
      if (this.loading === token) this.loading = null;
      this._setLoading(false);
      this._syncScrollbar();
      this._focus();
    }
  }

  _hasExternalContent() {
    return !!(this.options.contentUrl || this.options.contentId);
  }

  _openDialog(trigger) {
    const dialog = this.el;
    const modal = this.options.type !== 'panel';
    this._placePanel(trigger);
    dialog.hidden = false;

    if (!dialog.open) {
      if (modal && dialog.showModal) dialog.showModal();
      else if (dialog.show) dialog.show();
      else dialog.setAttribute('open', '');
    }

    this._open = true;
    dialog.classList.add('is-open');

    if (modal && !this._modalLocked) {
      modalLocks++;
      this._modalLocked = true;
      lockScroll(true);
    }

    if (this.options.type === 'panel') this._addPanelListeners();
  }

  _placePanel(trigger) {
    if (this.options.type !== 'panel' || !trigger) return;
    const gap = 8;
    const rect = trigger.getBoundingClientRect();
    const maxLeft = window.innerWidth - 16;
    const left = Math.max(8, Math.min(rect.left, maxLeft));
    const top = Math.max(8, rect.bottom + gap);
    this.el.style.setProperty('--ks-overlay-left', `${left}px`);
    this.el.style.setProperty('--ks-overlay-top', `${top}px`);
    this._panelTrigger = trigger;
    this._queuePanelPosition();
  }

  _queuePanelPosition() {
    if (this._raf || this.options.type !== 'panel' || !this._panelTrigger || !this.el.open) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      const gap = 8;
      const triggerRect = this._panelTrigger.getBoundingClientRect();
      const panelRect = this.el.getBoundingClientRect();
      let left = triggerRect.left;
      let top = triggerRect.bottom + gap;

      if (left + panelRect.width > window.innerWidth - gap) left = window.innerWidth - panelRect.width - gap;
      if (top + panelRect.height > window.innerHeight - gap && triggerRect.top > panelRect.height) top = triggerRect.top - panelRect.height - gap;

      this.el.style.setProperty('--ks-overlay-left', `${Math.max(gap, left)}px`);
      this.el.style.setProperty('--ks-overlay-top', `${Math.max(gap, top)}px`);
    });
  }

  _addPanelListeners() {
    document.addEventListener('pointerdown', this._boundOutside, true);
    document.addEventListener('keydown', this._boundKeydown, true);
    window.addEventListener('resize', this._boundReposition, { passive: true });
    window.addEventListener('scroll', this._boundReposition, { passive: true, capture: true });
  }

  _removePanelListeners() {
    document.removeEventListener('pointerdown', this._boundOutside, true);
    document.removeEventListener('keydown', this._boundKeydown, true);
    window.removeEventListener('resize', this._boundReposition);
    window.removeEventListener('scroll', this._boundReposition, true);
  }

  _onOutsidePointer(event) {
    if (!this._open || this.options.type !== 'panel') return;
    const target = event.target;
    if (this.el.contains(target) || this.opener?.contains?.(target)) return;
    if (this.options.closeOnOutside && this.options.scrimClose) this.hide();
  }

  _onKeydown(event) {
    if (event.key !== 'Escape' || !this._open) return;
    if (this.options.noEscape) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.hide();
  }

  _onCancel(event) {
    event.preventDefault();
    if (!this.options.noEscape) this.hide();
  }

  _onClick(event) {
    const target = event.target;
    const closer = target?.closest?.(CLOSE_SELECTOR);
    if (closer && this.el.contains(closer)) {
      event.preventDefault();
      this.hide();
      return;
    }
    if (target === this.el && this.options.closeOnOutside && this.options.scrimClose) this.hide();
  }

  _afterClose() {
    if (!this._open && this.el.hidden) return;
    this.el.hidden = true;
    this.el.classList.remove('is-open');
    this._open = false;
    this._removePanelListeners();

    if (this._modalLocked) {
      modalLocks = Math.max(0, modalLocks - 1);
      this._modalLocked = false;
      if (!modalLocks) lockScroll(false);
    }

    this._syncTriggers(false);
    const focusTarget = this._focusAfterClose || this.opener;
    this._focusAfterClose = null;
    if (focusTarget?.focus) focusTarget.focus({ preventScroll: true });
  }

  _syncTriggers(open) {
    this.triggers.forEach(trigger => {
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      trigger.setAttribute('aria-controls', this.el.id);
      trigger.setAttribute('aria-haspopup', 'dialog');
    });
  }

  _syncScrollbar() {
    const content = this.parts.content;
    if (!content?.isConnected) return;
    const width = getScrollbarWidth(content);
    this.el.style.setProperty('--dialog-sb-width', `${Math.max(0, width)}px`);
    content.classList.toggle('has-scrollbar', width > 0);
  }

  _focus() {
    if (!this.el.open) return;
    if (!focusInside(this.parts.body)) {
      const target = this.options.noClose ? this.el : this.parts.closeButton || this.el;
      target?.focus?.({ preventScroll: true });
    }
  }

  async show(trigger = null, options = null) {
    if (trigger && !isElement(trigger)) {
      options = trigger;
      trigger = null;
    }

    this._setOptions(trigger, options);
    if (trigger) {
      this.triggers.add(trigger);
      this.opener = trigger;
    } else {
      this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }

    if (this.options.toggle && this.el.open) {
      await this.hide();
      return this;
    }

    if (await runCallback(this.options.beforeShow, this, { overlay: this, trigger }) === false) return this;

    if (!this._hasExternalContent()) this._renderStaticContent();
    else if (!this.loaded) this._setLoading(true);

    this._openDialog(trigger);
    this._syncTriggers(true);
    this._syncScrollbar();
    this._focus();

    if (this._hasExternalContent()) await this._loadExternal(false);
    this.el.dispatchEvent(new CustomEvent('keystone:overlay:show', { detail: { overlay: this, trigger } }));
    return this;
  }

  async hide(focusTarget = null) {
    if (!this.el.open && this.el.hidden) return this;
    if (await runCallback(this.options.beforeHide, this, { overlay: this }) === false) return this;
    this._focusAfterClose = focusTarget || this.opener;
    if (this.el.open && this.el.close) this.el.close();
    else this.el.removeAttribute('open');
    this._afterClose();
    this.el.dispatchEvent(new CustomEvent('keystone:overlay:hide', { detail: { overlay: this } }));
    return this;
  }

  async update(options = null) {
    if (!options) {
      this.loaded = false;
      await this._loadExternal(true);
      return this;
    }

    const shouldReload = !!(options.contentUrl || options.url || options.externalContent || options.contentId);
    this._setOptions(options);
    this._renderStaticContent();
    if (shouldReload) {
      this.loaded = false;
      await this._loadExternal(true);
    }
    this._syncScrollbar();
    return this;
  }

  async destroy() {
    await this.hide();
    this.el.removeEventListener('click', this._boundClick);
    this.el.removeEventListener('cancel', this._boundCancel);
    this.el.removeEventListener('close', this._boundClose);
    this._removePanelListeners();
    instances.delete(this.el);
    this._keys.forEach(key => keyedInstances.delete(key));
    this._keys.clear();
    this.el.remove();
  }
}

function targetElement(options) {
  if (isElement(options.target)) return options.target;
  if (typeof options.target === 'string' && options.target) return query(options.target);
  return null;
}

function getOrCreateOverlay(options = {}, trigger = null) {
  options = normalizeOptions(options);
  const target = targetElement(options);

  if (isDialog(target)) {
    let instance = instances.get(target);
    if (!instance) {
      instance = new Overlay(options, target);
      registerInstance(instance, getInstanceKey(options, trigger), trigger);
    } else {
      instance._setOptions(options);
      if (trigger) triggerInstances.set(trigger, instance);
    }
    return instance;
  }

  if (target && !options.contentElement) {
    options.contentElement = target;
    options.id = options.id || `overlay-${safeId(target.id || target.getAttribute('name') || ++overlayId)}`;
  } else if (!target && typeof options.target === 'string' && options.target.charAt(0) === '#') {
    options.id = options.id || safeId(options.target);
  }

  const key = getInstanceKey(options, trigger);
  let instance = key ? keyedInstances.get(key) : trigger && triggerInstances.get(trigger);
  if (instance) {
    instance._setOptions(options);
    if (trigger) triggerInstances.set(trigger, instance);
    return instance;
  }

  instance = new Overlay(options);
  registerInstance(instance, key, trigger);
  return instance;
}

function overlayFromSource(source, options = null) {
  if (source instanceof Overlay) return { overlay: source, trigger: null, options: normalizeOptions(options) };
  if (isDialog(source)) return { overlay: getOrCreateOverlay(options || { target: source }, null), trigger: null, options: normalizeOptions(options) };

  if (source instanceof Event) {
    const trigger = source.target?.closest?.(TRIGGER_SELECTOR);
    if (!trigger) return null;
    return { overlay: getOrCreateOverlay(normalizeOptions(trigger, options), trigger), trigger, options: normalizeOptions(trigger, options) };
  }

  if (isElement(source)) {
    if (source.matches?.(TRIGGER_SELECTOR)) return { overlay: getOrCreateOverlay(normalizeOptions(source, options), source), trigger: source, options: normalizeOptions(source, options) };
    return { overlay: getOrCreateOverlay(normalizeOptions({ target: source }, options), null), trigger: null, options: normalizeOptions(options) };
  }

  if (typeof source === 'string') {
    const found = query(source);
    if (isDialog(found)) return { overlay: getOrCreateOverlay(normalizeOptions({ target: found }, options), null), trigger: null, options: normalizeOptions(options) };
    if (found) return { overlay: getOrCreateOverlay(normalizeOptions({ target: source }, options), null), trigger: null, options: normalizeOptions(options) };
    if (isHtmlString(source)) return { overlay: getOrCreateOverlay(normalizeOptions({ contentHtml: source }, options), null), trigger: null, options: normalizeOptions(options) };
    return { overlay: getOrCreateOverlay(normalizeOptions({ target: source }, options), null), trigger: null, options: normalizeOptions(options) };
  }

  if (isPlainObject(source) || !source) return { overlay: getOrCreateOverlay(normalizeOptions(source, options), null), trigger: null, options: normalizeOptions(source, options) };
  return null;
}

async function show(source, options) {
  const resolved = overlayFromSource(source, options);
  if (!resolved) return null;
  await resolved.overlay.show(resolved.trigger, resolved.options);
  return resolved.overlay;
}

async function hide(source, focusTarget) {
  const resolved = overlayFromSource(source);
  if (!resolved) return null;
  await resolved.overlay.hide(focusTarget);
  return resolved.overlay;
}

function create(options) {
  return getOrCreateOverlay(options);
}

function get(source) {
  const resolved = overlayFromSource(source);
  return resolved?.overlay || null;
}

function addGlobalClickListener(root = ROOT()) {
  if (!root || listenedRoots.has(root)) return;
  listenedRoots.add(root);
  root.addEventListener('click', event => {
    const trigger = event.target?.closest?.(TRIGGER_SELECTOR);
    if (!trigger || !root.contains(trigger)) return;
    event.preventDefault();
    show(event);
  });
}

export { Overlay, addGlobalClickListener, create, get, hide, show };

export default {
  Overlay,
  addGlobalClickListener,
  create,
  get,
  hide,
  show,
  open: show,
  close: hide
};
