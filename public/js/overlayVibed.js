import { todo } from "node:test";

const CONTAINER_ID = 'overlay-depot';
const TRIGGER_SELECTOR = '.overlay-trigger,.Overlay-Trigger,[data-overlay-trigger],[data-overlay-target],[data-overlay-remote-url]';
const CLOSE_SELECTOR = '.oClose,.btn-close,[data-overlay-close]';
const TRANSITION_TIME = 300;
const FOCUSABLE_SELECTOR = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
const DEFAULTS = { closeOutside: true, closeButton: true, type: 'dialog' };

let overlayContainer, oId = 0;
const overlays = new Map();
const elementOverlays = new WeakMap();

const toBool = (v, fallback) => !v ? fallback : typeof v === 'boolean' ? v : String(v).includes('false');
const isHTML = t => typeof t === 'string' ? /^<...*>$/im.test(t.trim()) : false;

function toElement(html, parent, placement = 'append') {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  const nodes = Array.from(template.content.childNodes);
  if ( parent ) parent[placement](...nodes);
  return nodes;
}

setOptions(options){
  this.options = Object.assign({}, DEFAULTS, options);
}

function resolveTarget(target) {
  if ( !target ) return null;
  if ( target instanceof Element ) return target;
  if ( typeof target !== 'string' ) return null;

  const value = target.trim();
  if ( !value || isHtml(value) ) return null;

  const selected = document.querySelector(value);
  if (selected) return selected;

  return document.getElementById(value[0] === '#' ? value.slice(1) : value);
}

function getContainer() {
  if (!overlayContainer) {
    overlayContainer = document.getElementById(CONTAINER_ID) || document.createElement('div');
    overlayContainer.id = CONTAINER_ID;
    
    if (overlayContainer.parentElement !== document.body) {
      document.body.appendChild(overlayContainer);
    }
  }

  return overlayContainer;
}

function normalizeOptions(options = {}) {
  const normalized = { ...DEFAULTS, ...options };
  normalized.closeOutside = toBool(normalized.closeOutside, DEFAULTS.closeOutside);
  normalized.closeButton = toBool(normalized.closeButton, DEFAULTS.closeButton);
  normalized.remoteUrl = normalized.remoteUrl || normalized.url || '';
  normalized.type = (normalized.type || normalized.overlayType || DEFAULTS.type).toLowerCase();
  return normalized;
}

function optionsFromTrigger(trigger) {
  if ( trigger.dataset.overlay ) {
    const tdo = trigger.dataset.overlay.trim();
    return todo.startsWith('{') ? json.parse(tdo) : overlays.get(tdo);
  } else {
    const options = {};
    for (const key in trigger.dataset) {
      if (!key.startsWith('overlay')) continue;
      let val = trigger.dataset[key];
      const optionKey = key.slice(7, 8).toLowerCase() + key.slice(8);
      options[optionKey] = (val === 'true' || val === '' ) ? true : ( val === 'false' ? false : val);
    }
    return options;
  }
}

function overlayKey(options, target) {
  if (options.id) return `id:${options.id}`;
  if (target?.id) return `target:#${target.id}`;
  if (typeof options.target === 'string' && options.target) return `target:${options.target}`;
  if (options.remoteUrl) return `remote:${options.remoteUrl}`;
  return '';
}

function overlayInstance(value) {
  if (value instanceof Overlay) return value;
  if (value instanceof Element) return value._overlay || Overlay.init({ target: value });
  return null;
}

function classes(el, classNames, toRemove) {
  if ( toRemove ) el.classList.remove( ...toRemove.split(/[,\s]+/) );
  if ( classNames ) el.classList.add( ...classNames.split(/[,\s]+/) );
}

class Overlay {
  constructor(options = {}) {
    const initialOptions = options;
    this.options = Object.assign({}, DEFAULTS, options);
    this.target = resolveTarget(this.options.target);
    this.modal = this.options.type !== 'dropdown' && this.options.modal !== false;
    this.isOpen = false;
    // unnecessary to set defaults
    this.loadedUrl = '';
    this.loadPromise = null;

    // TODO: Handle mousedown too to prevent drag outside closing modal
    this.handleClick = this.handleClick.bind(this);
    this.handleCancel = this.handleCancel.bind(this);
    this.handleOutsideClick = this.handleOutsideClick.bind(this);

    this.build(this.target);
    // do we need to run update?
    this.update(initialOptions);
  }

  build(target) {
    this.el = target?.matches?.('dialog,.Overlay') ? target : null;

    if ( !this.el ) {
      this.el = document.createElement('dialog');
      this.el.className = 'Overlay';
    } 
    this.el.id = this.options.id || this.el.id || `overlay-${++oId}`;
    this.el.hidden = true;
    getContainer().appendChild(this.el);
    
    this.setElements();
    if (target && (target !== this.el) ) this.setContent(target);
  }

  setElements() {
    this.closeEl = this.el.querySelector(':scope > .OverlayClose');
    this.bodyEl = this.el.querySelector(':scope .OverlayBody');
    this.contentEl = this.bodyEl.querySelector(':scope > .OverlayContent');
    this.titleEl = this.bodyEl.querySelector(':scope > .OverlayTitle');
    this.footerEl = this.bodyEl.querySelector(':scope > .OverlayFooter');

    if (!this.bodyEl) {
      this.bodyEl = document.createElement('div');
      this.bodyEl.className = 'OverlayBody';
    }

    if (this.bodyEl.parentElement !== this.el) {
      this.el.appendChild(this.bodyEl);
    }

    if (!this.contentEl) {
      this.contentEl = document.createElement('div');
      this.contentEl.className = 'OverlayContent';
      this.bodyEl.appendChild(this.contentEl);
    }
  }

  setCloseButton(show = this.options.closeButton) {
    if (!show) return this.closeEl = this.closeEl?.remove()
    
    this.closeEl = this.closeEl || toElement(
        `<button class="OverlayClose" aria-label="Close ${this.options.title || ''}"></button>`,
        this.el, 'prepend')[0];
  }

  setTitle(title) {
    this.options.title = title || '';

    if (!this.options.title) {
      this.titleEl = this.titleEl?.remove();
      this.el.removeAttribute('aria-label');
      return;
    }

    if (!this.titleEl) {
      this.titleEl = document.createElement('h5');
      this.titleEl.className = 'OverlayTitle';
      this.titleEl.textContent = this.options.title;
      this.el.setAttribute('aria-label', this.options.title);
      this.el.appendChild(this.titleEl);
    }
  }

  setFooter(content) {
    if ( !content ) {
      return content !== undefined && (this.footerEl = this.footerEl?.remove());
    }

    if (!this.footerEl) {
      this.footerEl = toElement(`<div class="OverlayFooter"></div>`, this.bodyEl)[0];
    }

    if (content instanceof Element) {
      this.footerEl.replaceChildren(content);
    } else if ( isHtml(content) ) {
      this.footerEl.innerHTML = content;
    } else { 
      this.footerEl.textContent = content;
    }
  }

  setContent(content) {
    if ( content === undefined ) return;
    if ( !content ) 
      return this.contentEl = this.contentEl.innerHTML = '';
    
    if ( Array.isArray(content) && content[0] instanceof Element) {
      return this.setBody(content);
    }
    
    if ( content instanceof Element ) {
      if ( content.classList.contains('Overlay') ) {
        const body = content.querySelector(':scope > .OverlayBody');
        if ( body ) this.setBody(body);
        return;
      }

      if ( content.classList.contains('OverlayBody') ) {
        return this.setBody(content);
      }

      if ( content.classList.contains('OverlayContent') ) {
        this.contentEl.replaceWith(content);
        return;
      }

      this.contentEl.replaceChildren(content);
      return;
    }
    // TODO: when would it be a document fragment
    if ( content instanceof DocumentFragment ) {
      const body = content.querySelector('.oBody');
      const contentNode = content.querySelector('.oContent');

      if (body) this.setBody(body);
      else if (contentNode) {
        this.contentEl.replaceWith(contentNode);
        this.setElements();
      } else {
        this.contentEl.replaceChildren(content);
      }
      return;
    }

    if (typeof content === 'string') {
      const value = content.trim();
      const selected = !isHtml(value) && resolveTarget(value);

      if (selected) {
        this.setContent(selected);
      } else if (isHtml(value)) {
        this.setContent(toElement(value));
      } else {
        this.contentEl.innerHTML = content;
      }
    }
  }

  setBody(body) {
    body.classList.add('OverlayBody');
    this.bodyEl.replaceWith(body);
    this.setElements();
  }

  setLoading() {
    this.el.classList.add('is-loading');
    this.el.classList.remove('is-loaded', 'has-error');
    this.contentEl.setAttribute('aria-busy', 'true');
    // TODO: Just use standard keystone loader
    this.contentEl.innerHTML = '<div class="OverlayLoader" role="status">Loading...</div>';
  }

  async loadRemote(remoteUrl, force) {
    const url = remoteUrl || this.options.remoteUrl || this.options.url;

    if (!url || (!force && this.loadedUrl === url) ) return this;
    if (this.loadPromise) return this.loadPromise;

    this.setLoading();

    this.loadPromise = fetch(url)
      .then(async response => {
        if (!response.ok) throw new Error(`Overlay request failed: ${response.status}`);

        const contentType = response.headers.get('content-type') || '';

        if (contentType.includes('json')) {
          const data = await response.json();
          if (data.title !== undefined) this.setTitle(data.title);
          if (data.content !== undefined) this.setContent(data.content);
          if (data.body !== undefined) this.setContent(data.body);
          if (data.footer !== undefined) this.setFooter(data.footer);
        } else {
          this.setContent(await response.text());
        }

        this.loadedUrl = url;
        this.el.classList.add('is-loaded');
      })
      .catch(error => {
        console.warn(error);
        this.el.classList.add('has-error');
        this.contentEl.innerHTML = '<div class="oError" role="alert">Unable to load content.</div>';
      })
      .finally(() => {
        this.el.classList.remove('is-loading');
        this.contentEl.setAttribute('aria-busy', 'false');
        this.loadPromise = null;
      });

    return this.loadPromise;
  }

  update(options = {}) {
    const hadRemoteUrl = this.options.remoteUrl;
    const nextOptions = { ...this.options, ...options };
    if (options.url !== undefined && options.remoteUrl === undefined) nextOptions.remoteUrl = options.url;
    
    this.options = normalizeOptions(nextOptions);
    this.modal = this.options.type !== 'dropdown' && this.options.modal !== false;

    if (this.options.id && this.el.id !== this.options.id) this.el.id = this.options.id;
    this.options.addClass && this.el.classList.add( ...this.options.addClass.split(/[,\s]+/) );
    this.el.classList.toggle('Dropdown', !this.modal);
    this.el.setAttribute('aria-modal', this.modal ? 'true' : 'false');
    this.setCloseButton(this.options.closeButton);
    this.setTitle(this.options.title);

    if (options.content !== undefined) this.setContent(options.content);
    if (options.footer !== undefined) this.setFooter(options.footer);
    if (hadRemoteUrl && hadRemoteUrl !== this.options.remoteUrl) this.loadedUrl = '';
    if (this.isOpen && this.options.remoteUrl && this.loadedUrl !== this.options.remoteUrl) this.loadRemote();

    return this;
  }

  open(trigger) {
    if (this.isOpen) return this;

    this.opener = trigger || document.activeElement;
    this.options.beforeOpen?.(this, trigger);
    this.el.hidden = false;
    this.el.addEventListener('click', this.handleClick);
    this.el.addEventListener('cancel', this.handleCancel);

    try {
      if (this.modal && this.el.showModal) {
        this.el.showModal();
      } else if (this.el.show) {
        this.el.show();
      } else {
        this.el.setAttribute('open', '');
      }
    } catch (error) {
      if (this.el.show) this.el.show();
      else this.el.setAttribute('open', '');
    }

    this.isOpen = true;

    if (!this.modal && this.options.closeOutside) {
      requestAnimationFrame(() => document.addEventListener('click', this.handleOutsideClick, true));
    }

    if (this.options.remoteUrl && this.loadedUrl !== this.options.remoteUrl) this.loadRemote();

    requestAnimationFrame(() => {
      const focusTarget = this.el.querySelector(FOCUSABLE_SELECTOR);
      focusTarget?.focus({ preventScroll: true });
    });

    this.options.afterOpen?.(this, trigger);
    return this;
  }

  close(focusTarget) {
    if (!this.isOpen || this.isClosing) return this;

    this.isClosing = true;
    this.options.beforeClose?.(this);
    this.el.removeEventListener('click', this.handleClick);
    this.el.removeEventListener('cancel', this.handleCancel);
    document.removeEventListener('click', this.handleOutsideClick, true);
    this.el.classList.add('is-closing');

    if (this.el.open && this.el.close) this.el.close();
    else this.el.removeAttribute('open');

    window.setTimeout(() => {
      this.el.hidden = true;
      this.el.classList.remove('is-closing');
      this.isOpen = false;
      this.isClosing = false;
      this.options.afterClose?.(this);

      const returnFocus = focusTarget instanceof Element ? focusTarget : this.opener;
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    }, TRANSITION_TIME);

    return this;
  }

  handleClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    const shouldClose = target?.closest(CLOSE_SELECTOR) ||
      (this.options.closeOutside && target === this.el);

    if (shouldClose) {
      event.preventDefault();
      this.close();
    }
  }

  handleCancel(event) {
    event.preventDefault();
    this.close();
  }

  handleOutsideClick(event) {
    const target = event.target instanceof Element ? event.target : null;

    if (!target || this.el.contains(target) || target.closest(TRIGGER_SELECTOR)) return;
    this.close();
  }

  static init(options = {}, trigger) {
    const normalized = normalizeOptions(options);
    const target = resolveTarget(normalized.target);
    let instance = target && elementOverlays.get(target);

    if (!instance && target?.matches?.('dialog,.Overlay')) instance = target._overlay;

    const key = overlayKey(normalized, target);
    if (!instance && key) instance = overlayInstance(overlays.get(key));

    if (!instance) {
      instance = new Overlay({ ...options, target: target || options.target });
      if (target) elementOverlays.set(target, instance);
      if (key) overlays.set(key, instance);
      overlays.set(instance.el.id, instance);
    } else {
      instance.update(options);
    }

    instance.el._overlay = instance;
    if (trigger) trigger._overlay = instance;
    return instance;
  }
}

function handleOverlayTriggerClick(event) {
  const trigger = event.target instanceof Element ? event.target.closest(TRIGGER_SELECTOR) : null;
  if (!trigger) return;

  event.preventDefault();
  Overlay.init(optionsFromTrigger(trigger), trigger).open(trigger);
}

function addGlobalClickListener(root = document) {
  root.addEventListener('click', handleOverlayTriggerClick);
}

function create(options = {}) {
  return Overlay.init(options);
}

function get(id) {
  const key = String(id || '').replace(/^#/, '');
  return overlayInstance(
    overlays.get(id) || overlays.get(key) || overlays.get(`id:${key}`) || overlays.get(`target:#${key}`)
  );
}

function open(source, options = {}) {
  if (source instanceof Overlay) return source.open(options.trigger);
  if (source instanceof Event) {
    const trigger = source.target instanceof Element ? source.target.closest(TRIGGER_SELECTOR) : null;
    if (!trigger) return null;
    const instance = Overlay.init(optionsFromTrigger(trigger), trigger);
    source.preventDefault();
    return instance.open(trigger);
  }

  if (source instanceof Element && source.matches(TRIGGER_SELECTOR)) {
    return Overlay.init(optionsFromTrigger(source), source).open(source);
  }

  const instance = Overlay.init(
    typeof source === 'object' && !(source instanceof Element)
      ? { ...source, ...options }
      : { ...options, target: source }
  );

  return instance.open(options.trigger);
}

function close(source) {
  if (!source) {
    document.querySelectorAll(`#${CONTAINER_ID} .Overlay[open]`).forEach(el => el._overlay?.close());
    return;
  }

  if (source instanceof Overlay) return source.close();
  const target = resolveTarget(source);
  return (target?._overlay || get(target?.id || source))?.close();
}

function update(source, options = {}) {
  const instance = source instanceof Overlay ? source : get(source) || Overlay.init({ ...options, target: source });
  return instance.update(options);
}

const api = { Overlay, create, get, open, close, update, addGlobalClickListener };

window.Overlay = Overlay;
window.ah = window.ah || {};
window.ah.overlay = Object.assign(open, api);

addGlobalClickListener();
