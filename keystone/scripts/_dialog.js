import {
  datasetToObject,
  focusInside,
  getElementFromThing,
  getScrollbarWidth,
  lockScroll
} from './_utils.js?v=version';
import { uniqueId } from './_utilities/unique-id.js?v=version';

/**
 * @typedef {Object} DialogCallbackDetail
 * @property {Dialog} dialog The instance running the callback.
 * @property {Element|null} [trigger] Trigger supplied to beforeShow.
 * @property {string} [url] Request URL for beforeLoad and afterLoad.
 * @property {AbortSignal} [signal] Request cancellation signal for load callbacks.
 * @property {Element|string} [html] Loaded HTML or the original Element supplied to afterLoad, including c_body from JSON assets.
 */

/**
 * Synchronous show/hide callback supplied directly through JavaScript options.
 * @callback DialogCallback
 * @this {Dialog}
 * @param {DialogCallbackDetail} detail Callback context.
 * @returns {boolean|void} Return false to cancel opening or closing.
 */

/**
 * Loading callback supplied directly through JavaScript options; may be asynchronous.
 * @callback DialogLoadCallback
 * @this {Dialog}
 * @param {DialogCallbackDetail} detail Request context.
 * @returns {boolean|void|Promise<boolean|void>} beforeLoad may return false to skip loading; afterLoad ignores the result.
 */

/**
 * Custom content loader supplied directly through JavaScript options.
 * @callback DialogLoader
 * @this {Dialog}
 * @param {DialogCallbackDetail} detail Includes the dialog and an AbortSignal.
 * @returns {Promise<Element|string>} An Element or HTML string for .dContent, or a complete dialog element or markup.
 */

/**
 * @typedef {Object} DialogOptions
 * @property {Element|string} [target] Existing dialog or element, or its selector. Non-dialog elements are moved into a generated dialog.
 * @property {string} [id] Dialog ID; generated when omitted.
 * @property {string} [title] Header text. Omit to preserve the header; an empty string hides it.
 * @property {'dialog'|'sheet'} [type='dialog'] Modal presentation type; use addClass for lightbox styling.
 * @property {string} [addClass=''] Space-separated custom dialog classes. Desktop widths: sm (22.5rem), md (30rem), lg (40rem), xl (50rem). Omit for responsive sizing. Use left for left-opening sheets.
 * @property {Node|string} [content] HTML or a DOM node for .dContent. Elements stay in the dialog until replaced or destroyed; template contents are cloned.
 * @property {DialogLoader} [loader] Load an Element or HTML string on first open and cache it until reloaded. Takes precedence over url and contentId.
 * @property {string} [url] HTML or content asset JSON endpoint fetched on first open and cached until reloaded.
 * @property {string} [contentId] Content asset ID encoded into the global CONTENT_ASSET_URL template.
 * @property {boolean} [closeButton=true] Show the corner close button.
 * @property {'close'|'back'} [mobileCloseButton='close'] Use a left back arrow instead of the close icon below 768px. Both dismiss the dialog; closeButton controls visibility.
 * @property {boolean} [closeEscape=true] Close when Escape is pressed.
 * @property {boolean} [closeOutside=true] Close on backdrop clicks.
 * @property {boolean} [toggle=false] Activating an already open dialog closes it.
 * @property {number|string} [width] Desktop dialog width in pixels or a CSS length. Mobile always uses 100% width.
 * @property {number|string} [height] Dialog height in pixels or a CSS length.
 * @property {number|string} [defaultWidth] Desktop width while remote content loads. Mobile always uses 100% width.
 * @property {number|string} [defaultHeight] Minimum content height while loading; CSS defaults to 8rem.
 * @property {DialogCallback} [beforeShow] Runs synchronously before opening; returning false cancels opening. Omit when unused.
 * @property {DialogCallback} [beforeHide] Runs synchronously before a requested close; returning false cancels closing. Omit when unused.
 * @property {DialogLoadCallback} [beforeLoad] Runs before each load; returning false skips loading. Omit when unused.
 * @property {DialogLoadCallback} [afterLoad] Runs after loaded content is installed. Omit when unused.
 */

/**
 * @typedef {Object} DialogShowOptions
 * @property {Element|string} [opener] Focus restoration target. Defaults to the active element.
 * @property {string} [title] Replace the title for this and subsequent openings.
 * @property {string} [addClass] Replace managed custom classes for this and subsequent openings.
 */

// configuration
const HEADER_ELEMENT = 'h2';

const DEFAULTS = {
  type: 'dialog',
  addClass: '',
  closeButton: true,
  mobileCloseButton: 'close',
  closeOutside: true,
  closeEscape: true,
  toggle: false,
};


const TRIGGER_SELECTOR = '.dialog-trigger';
const CLOSE_SELECTOR = '[data-dialog-close],.btn-close';
const EVENT_PREFIX = 'dialog';
const SOURCE_KEYS = ['content', 'url', 'contentId', 'loader'];
const mobileViewport = window.matchMedia('(max-width: 767.98px)');
const instances = new WeakMap();
const triggerInstances = new WeakMap();
const openDialogs = [];
let listening = false;
let contentAssetUrl = '/examples/content-assets/{id}.json';

const DIALOG_CONTENT = `
  <button type="button" class="btn-close"></button>
  <div class="dBody">
    <div class="dContent"></div>
  </div>
`;

const setContentAssetUrl = newUrl => contentAssetUrl = newUrl;

function getContentUrl(options) {
  if (options.url) return options.url;
  if (options.contentId) {
    return contentAssetUrl.replaceAll('{id}', encodeURIComponent(options.contentId));
  }
}

function readParts(dialog) {
  const body = dialog.querySelector(':scope > .dBody');

  return {
    body,
    content: body.querySelector(':scope > .dContent'),
    header: body.querySelector(':scope > .dHeader'),
    footer: body.querySelector(':scope > .dFooter'),
    closeButton: dialog.querySelector(':scope > .btn-close')
  };
}

function runCallback(callback, dialog, detail = {}) {
  if (typeof callback === 'function') {
    return callback.call(dialog, Object.assign({ dialog }, detail));
  }
}

/** A modal dialog or sheet instance. Use create() to reuse existing instances. */
export class Dialog {
  /**
   * Initialize a dialog without opening it. Requires document.body to exist.
   * @param {DialogOptions} [options={}] Initial configuration.
   * @param {HTMLDialogElement|null} [dialog=null] Existing dialog to retain, or null to generate one.
   */
  constructor(options = {}, dialog = null) {
    this.el = dialog || document.createElement('dialog');
    this.options = Object.assign({}, DEFAULTS, datasetToObject(this.el.dataset), options);
    this.loaded = false;
    this.triggers = new Set();
    this._addedClasses = [];
    this._open = false;
    this.destroyed = false;
    this.listeners = new AbortController();

    this.el.id = this.el.id || this.options.id || uniqueId('dialog');
    this.el.classList.add('Dialog');
    this.el.tabIndex = -1;
    this.el.setAttribute('closedby', 'closerequest');
    if (!this.el.open) {
      this.el.hidden = true;
    }
    if (!this.el.isConnected) {
      document.body.appendChild(this.el);
    }
    if (!dialog) {
      this.el.innerHTML = DIALOG_CONTENT;
    }

    this.parts = readParts(this.el);
    this.el.classList.toggle('sheet', this.options.type === 'sheet');
    this.el.setAttribute('aria-modal', 'true');
    this.applyOptions();
    instances.set(this.el, this);

    const listenerOptions = { signal: this.listeners.signal };
    mobileViewport.addEventListener('change', () => this.updateCloseButton(), listenerOptions);
    this.el.addEventListener('click', event => this.clickHandler(event), listenerOptions);
    this.el.addEventListener('pointerdown', event => {
      this._outsideStart = event.target === this.el && this.isOutsideBounds(event);
    }, listenerOptions);
    this.el.addEventListener('cancel', event => {
      event.preventDefault();
      if (this.options.closeEscape && openDialogs.at(-1) === this) {
        this.hide();
      }
    }, listenerOptions);
    this.el.addEventListener('close', () => {
      if (!this.el.open) {
        this.afterClose();
      }
    }, listenerOptions);
  }

  applyOptions() {
    const { el, options, parts } = this;

    el.classList.remove(...this._addedClasses);
    this._addedClasses = options.addClass.split(/\s+/).filter(name => {
      return name && !el.classList.contains(name);
    });
    el.classList.add(...this._addedClasses);

    let title = this.contentTitle ?? options.title;

    if (title && !parts.header) {
      parts.header = document.createElement(HEADER_ELEMENT);
      parts.header.className = 'dHeader';
      parts.body.prepend(parts.header);
    }

    if (parts.header) {
      parts.header.hidden = title === '';

      if (title) parts.header.textContent = String(title);

      if (!parts.header.hidden) {
        parts.header.id = parts.header.id || uniqueId(`${el.id}-title`);
        el.setAttribute('aria-labelledby', parts.header.id);
      } else {
        el.removeAttribute('aria-labelledby');
      }
    }

    const labelIds = el.getAttribute('aria-labelledby')?.split(/\s+/);

    if (!parts.header && labelIds?.some(id => !document.getElementById(id))) {
      el.removeAttribute('aria-labelledby');
    }

    if (!el.hasAttribute('aria-labelledby')) {
      el.setAttribute('aria-label', el.getAttribute('aria-label') || 'Dialog');
    }

    this.updateCloseButton();

    for (const key of ['width', 'height', 'defaultWidth', 'defaultHeight']) {
      const name = key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
      const property = `--dialog-${name}`;
      const value = options[key];

      if (value != null && value !== '') {
        el.style.setProperty(property, typeof value === 'number' ? `${value}px` : value);
      } else {
        el.style.removeProperty(property);
      }
    }
  }

  updateCloseButton() {
    const { el, options, parts } = this;
    const back = options.mobileCloseButton === 'back';
    const title = parts.header?.hidden ? '' : parts.header?.textContent.trim();

    el.classList.toggle('mobile-back', options.closeButton && back);
    parts.closeButton.setAttribute('aria-controls', el.id);
    parts.closeButton.hidden = !options.closeButton;
    parts.closeButton.setAttribute('aria-label', back && mobileViewport.matches
      ? 'Back' : title ? `Close ${title}` : 'Close dialog');
  }

  /**
   * Render local or loaded HTML, a DOM node, or cloned template content.
   * Complete dialog markup replaces the inner structure; other content fills .dContent.
   * @param {Node|string} content Content to render. Moved nodes stay in the dialog.
   * @returns {void}
   */
  render(content) {
    if (content == null) return;

    if (content instanceof HTMLTemplateElement) {
      content = content.content.cloneNode(true);
    } else if (typeof content === 'string') {
      const template = document.createElement('template');
      template.innerHTML = content;
      content = template.content;
    } else if (content instanceof Element) {
      content.hidden = false;
      instances.set(content, this);
    }

    const dialog = content instanceof DocumentFragment ? content.firstElementChild : content;

    if (dialog instanceof HTMLDialogElement) {
      // Keep the live dialog's identity, configuration, and event listeners.
      this.el.replaceChildren(...dialog.childNodes);
      this.parts = readParts(this.el);
      this.applyOptions();
    } else {
      this.parts.content.replaceChildren(content);
    }

    this.loaded = true;
  }

  setLoading(loading) {
    this.el.style.removeProperty('--dialog-loading-height');
    this.el.classList.toggle('is-loading', loading);
    this.parts.content.setAttribute('aria-busy', String(loading));
    if (loading) {
      this.el.style.setProperty('--dialog-loading-height', `${this.el.offsetHeight}px`);
    }
  }

  cancelLoad() {
    this.loading?.abort();
    this.loading = null;
    this.setLoading(false);
  }

  async load() {
    const { loader } = this.options;
    const url = getContentUrl(this.options);

    if (!loader && !url) return;

    this.cancelLoad();
    this.loaded = false;
    const controller = this.loading = new AbortController();
    const current = () => this.loading === controller
      && !controller.signal.aborted
      && !this.destroyed;

    try {
      this.setLoading(true);
      const allowed = await runCallback(this.options.beforeLoad, this, {
        url,
        signal: controller.signal
      });

      if (allowed === false || !current()) return;
      this.el.classList.remove('is-error');
      let content;

      if (loader) {
        content = await runCallback(loader, this, { url, signal: controller.signal });
      } else {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });

        if (!response.ok) {
          throw new Error(`Dialog content request failed: ${response.status}`);
        }

        const json = response.headers.get('content-type')?.includes('application/json');
        const data = json ? await response.json() : await response.text();
        if (!current()) return;

        content = json ? data.c_body || '' : data;

        if (json) {
          this.contentTitle = data.name;
          this.applyOptions();
        }
      }

      if (!current()) return;
      this.render(content);
      this.el.classList.add('is-loaded');
      await runCallback(this.options.afterLoad, this, {
        url,
        html: content,
        signal: controller.signal
      });
    } catch (error) {
      if (!current()) return;

      this.loaded = false;
      this.el.classList.add('is-error');
      this.el.classList.remove('is-loaded');
      this.parts.content.textContent = 'Unable to load content. Close and reopen to try again.';
      this.emit('error', { error, url });
    } finally {
      if (current()) {
        this.loading = null;
        this.setLoading(false);
        this.syncScrollbar();
        const needsFocus = [this.el, this.parts.closeButton, document.body].includes(document.activeElement);

        if (this.el.open && needsFocus) {
          this.setFocus();
        }
      }
    }
  }

  syncScrollbar() {
    const width = Math.max(0, getScrollbarWidth(this.parts.body));
    this.el.style.setProperty('--dialog-sb-width', `${width}px`);
    this.parts.body.classList.toggle('has-scrollbar', width > 0);
  }

  setFocus() {
    if (!this.el.open) return

    for (const part of [this.parts.content, this.parts.header, this.parts.footer]) {
      if (part && !part.hidden && focusInside(part)) return;
    }
    (this.options.closeButton ? this.parts.closeButton : this.el).focus({ preventScroll: true });
  }

  syncTriggers(open) {
    for (const trigger of this.triggers) {
      trigger.setAttribute('aria-expanded', String(open));
      trigger.setAttribute('aria-controls', this.el.id);
      trigger.setAttribute('aria-haspopup', 'dialog');
    }
  }

  emit(name, detail = {}) {
    this.el.dispatchEvent(new CustomEvent(`${EVENT_PREFIX}:${name}`, {
      bubbles: true,
      detail: Object.assign({ dialog: this }, detail)
    }));
  }

  isOutsideBounds(event) {
    const rect = this.el.getBoundingClientRect();

    return event.clientX < rect.left
      || event.clientX > rect.right
      || event.clientY < rect.top
      || event.clientY > rect.bottom;
  }

  clickHandler(event) {
    if (openDialogs.at(-1) !== this) return

    const closer = event.target.closest(CLOSE_SELECTOR);

    if (closer && closer.closest('dialog, [popover]') === this.el) {
      event.preventDefault();
      this.hide();
    } else if (event.target === this.el
      && this._outsideStart
      && this.isOutsideBounds(event)
      && this.options.closeOutside) {
      this.hide();
    }

    this._outsideStart = false;
  }

  openDialog() {
    this.el.hidden = false;
    this.el.showModal();

    this._open = true;
    openDialogs.push(this);
    lockScroll(true);

    this.syncTriggers(true);
    this.syncScrollbar();
    this.setFocus();
  }

  afterClose(focusTarget = this.opener) {
    if (!this._open) return

    this._open = false;
    this.cancelLoad();
    const index = openDialogs.indexOf(this);
    if (index !== -1) {
      openDialogs.splice(index, 1);
    }
    lockScroll(openDialogs.length > 0);
    this.syncTriggers(false);
    // Leave display/overlay exit transitions to CSS; the native dialog is already closed.
    const focus = getElementFromThing(focusTarget);
    const top = openDialogs.at(-1);

    if (focus?.isConnected && (!top || top.el.contains(focus))) {
      focus.focus({ preventScroll: true });
    }

    this.emit('hide');
  }

  /**
   * Open with the saved configuration and optional title, classes, or opener.
   * Runs beforeShow synchronously and honors cancellation and toggle.
   * Waits for loading to settle.
   * Change content with update(), and load the current source again with reload().
   * @param {DialogShowOptions} [options={}] Presentation and focus overrides.
   * @returns {Promise<Dialog>} This instance, including when opening is canceled.
   * @throws {Error} If this instance has been destroyed.
   */
  async show(options = {}) {
    if (this.destroyed) throw new Error('This dialog has been destroyed.');

    this.options.title = options.title || this.options.title;
    this.options.addClass = options.addClass || this.options.addClass
    this.applyOptions();

    if (this.options.toggle && this.el.open) return this.hide();
    if (this.el.open) return this;

    const opener = getElementFromThing(options.opener) || document.activeElement;
    const trigger = this.triggers.has(opener) ? opener : null;
    const allowed = runCallback(this.options.beforeShow, this, { trigger });

    if (allowed === false || this.destroyed) return this;

    this.opener = opener;
    if (!this.options.loader && !getContentUrl(this.options) && !this.loaded) {
      this.render(this.options.content);
    }
    this.openDialog();
    this.emit('show', { trigger });

    if (this.el.open && !this.loaded) {
      await this.load();
    }

    return this;
  }

  /**
   * Close synchronously, abort pending loading, and restore focus.
   * A synchronous beforeHide result of false leaves the dialog open.
   * @param {Element|string|null} [focusTarget=this.opener] Element or selector to focus; null skips focus restoration.
   * @returns {Dialog} This instance, including when closing is canceled.
   */
  hide(focusTarget = this.opener) {
    if (!this.el.open) {
      this.cancelLoad();
      return this;
    }

    const allowed = runCallback(this.options.beforeHide, this);

    if (allowed === false || this.destroyed) return this;
    this.el.close();
    this.afterClose(focusTarget);
    return this;
  }

  /**
   * Replace the content source without opening a closed dialog.
   * Supply one source: content, url, contentId, or loader. Configuration stays unchanged.
   * Aborts an outstanding request and removes the previous content when replaced.
   * @param {{content?: Node|string, url?: string, contentId?: string, loader?: DialogLoader}} source Replacement content source.
   * @returns {Promise<Dialog>} This instance after rendering or loading settles.
   * @throws {Error} If this instance has been destroyed.
   */
  async update(source) {
    if (this.destroyed) throw new Error('This dialog has been destroyed.');

    this.cancelLoad();
    instances.delete(this.options.content);
    this.contentTitle = undefined;
    this.applyOptions();
    this.loaded = false;
    this.el.classList.remove('is-loaded', 'is-error');

    for (const key of SOURCE_KEYS) {
      delete this.options[key];
      if (Object.hasOwn(source, key)) {
        this.options[key] = source[key];
      }
    }

    if (this.options.loader || getContentUrl(this.options)) {
      await this.load();
    } else {
      this.render(this.options.content);
      this.syncScrollbar();

      if (document.activeElement === document.body) {
        this.setFocus();
      }
    }

    return this;
  }

  /**
   * Run the current loader or fetch the remote source again, replacing its cached content.
   * Does not open a closed dialog. Has no effect on local content.
   * @returns {Promise<Dialog>} This instance after loading settles.
   * @throws {Error} If this instance has been destroyed.
   */
  async reload() {
    if (this.destroyed) throw new Error('This dialog has been destroyed.');

    await this.load();
    return this;
  }

  /**
   * Unconditionally close and release this instance, bypassing beforeHide.
   * Abort requests, remove listeners and associations, and remove the dialog.
   * All dialog content, including moved DOM nodes, is removed with it.
   * @returns {Dialog} This destroyed instance. Repeated calls have no effect.
   */
  destroy() {
    if (this.destroyed) return this;

    this.destroyed = true;
    this.cancelLoad();
    this.el.close();
    this.afterClose();
    this.listeners.abort();

    for (const trigger of this.triggers) {
      triggerInstances.delete(trigger);
      trigger.removeAttribute('aria-expanded');
      trigger.removeAttribute('aria-controls');
      trigger.removeAttribute('aria-haspopup');
    }

    this.triggers.clear();
    instances.delete(this.options.content);
    instances.delete(this.el);
    if (this.target) {
      instances.delete(this.target);
    }
    this.el.remove();

    return this;
  }
}

/**
 * Look up an existing instance without creating or opening a dialog.
 * @param {Element|string|null} source Dialog, moved element, registered trigger, or selector.
 * @returns {Dialog|null} The associated instance, or null when unknown or destroyed.
 */
export function get(source) {
  const element = getElementFromThing(source);
  const dialog = element ? instances.get(element) || triggerInstances.get(element) : null;
  return dialog && !dialog.destroyed ? dialog : null;
}

/**
 * Create without opening, or reuse the instance associated with a target or ID.
 * Options configure a new instance only. Use update() to change its content.
 * @param {DialogOptions} [options={}] Configuration with an explicit target, content, url, contentId, or loader.
 * @returns {Dialog} The new or existing instance.
 * @throws {Error} If an explicit target cannot be found.
 */
export function create(options = {}) {
  const target = getElementFromThing(options.target || (options.id && `#${options.id}`));

  if (options.target && !(target instanceof Element)) {
    throw new Error(`Dialog target not found: ${options.target}`);
  }

  const existing = get(target);
  if (existing) return existing;

  const element = target instanceof HTMLDialogElement ? target : null;
  const configuration = Object.assign({}, options);

  if (target instanceof Element && !element) {
    configuration.content = target;
  }

  const dialog = new Dialog(configuration, element);
  dialog.target = target;
  if (target instanceof Element) {
    instances.set(target, dialog);
  }

  return dialog;
}

/**
 * Open a dialog or trigger, creating its instance on first use.
 * Trigger attributes and options configure the initial instance. Later calls
 * may change its title, addClass, or opener; use update() for content changes.
 * @param {Element|string} target Dialog, trigger, moved element, or selector.
 * @param {DialogOptions & DialogShowOptions} [options={}] Initial configuration and opening overrides.
 * @returns {Promise<Dialog>} The instance after opening and loading settle.
 * @throws {Error} If the target is missing or opening fails.
 */
export async function show(target, options = {}) {
  const element = getElementFromThing(target);
  const trigger = element instanceof Element && element.matches(TRIGGER_SELECTOR) ? element : null;
  const configuration = trigger
    ? Object.assign({}, datasetToObject(trigger.dataset), options)
    : Object.assign({}, options, { target });
  const dialog = get(element) || create(configuration);

  if (trigger) {
    dialog.triggers.add(trigger);
    triggerInstances.set(trigger, dialog);
  }

  return dialog.show(Object.assign({}, configuration, { opener: options.opener || trigger }));
}

/**
 * Close an existing dialog synchronously without creating one. Honors beforeHide cancellation.
 * @param {Element|string} source Dialog, moved element, registered trigger, or selector.
 * @param {Element|string|null} [focusTarget] Element or selector to focus; defaults to the opener, or null to skip restoration.
 * @returns {Dialog|null} The instance, including when closing is canceled, or null when unknown.
 */
export function hide(source, focusTarget) {
  const dialog = get(source);
  return dialog ? dialog.hide(focusTarget) : null;
}

/**
 * Register delegated dialog triggers on document.body once.
 * Call after the body exists. Handles .dialog-trigger,
 * ignoring disabled triggers and clicks whose default action was prevented.
 * Opening failures emit a bubbling dialog:error event on the trigger
 * with { error, trigger } in detail. Repeated calls have no effect.
 *
 * @returns {void}
 */
export function addGlobalClickListener() {
  if (listening) {
    return;
  }
  listening = true;
  document.body.addEventListener('click', event => {
    if (event.defaultPrevented) return
    const trigger = event.target.closest(TRIGGER_SELECTOR);
    if (!trigger || trigger.matches(':disabled,[aria-disabled="true"]')) return
    event.preventDefault();
    show(trigger).catch(error => {
      trigger.dispatchEvent(new CustomEvent(`${EVENT_PREFIX}:error`, {
        bubbles: true,
        detail: { error, trigger }
      }));
    });
  });
}

export default { Dialog, create, get, show, hide, setContentAssetUrl, addGlobalClickListener };
