/**
 * @typedef {Event|string|Element|HTMLDialogElement} DialogSource
 */

/**
 * @typedef {Object} DialogOptions
 * @property {string|HTMLDialogElement} [target]
 * @property {boolean} [noEscape]
 * @property {string} [externalContent]
 * @property {string} [contentElement]
 * @property {string} [title]
 * @property {string} [body]
 */

const DIALOG_CLASS = 'Dialog';
const TRIGGER_SELECTOR = '.Dialog-Trigger, .dialog-trigger';

let dialogCounter = 0;
/** @type {WeakMap<HTMLDialogElement, { click: (event: Event) => void, close: (event: Event) => void, cancel: (event: Event) => void }>} */
const dialogListeners = new WeakMap();

/**
 * @param {string|boolean|null|undefined} value
 * @returns {boolean}
 */
const isTrue = value => {
  if (typeof value === 'boolean') return value;
  return value === '' || value === 'true' || value === '1';
};

/**
 * @param {HTMLDialogElement} dialog
 * @returns {HTMLElement}
 */
const ensureContentRoot = dialog => {
  /** @type {HTMLElement|null} */
  let content = dialog.querySelector(':scope > .dContent');
  if (!content) {
    content = document.createElement('div');
    content.className = 'dContent';
    dialog.appendChild(content);
  }
  return content;
};

/**
 * @param {DialogOptions} [options]
 * @returns {HTMLDialogElement}
 */
const createDialog = (options = {}) => {
  const dialog = document.createElement('dialog');
  dialog.id = (typeof options.target === 'string' && options.target.startsWith('#'))
    ? options.target.slice(1)
    : `dialog-ai-${++dialogCounter}`;
  dialog.className = DIALOG_CLASS;
  dialog.hidden = true;
  dialog.innerHTML = `
    <button type="button" class="dClose" data-dialog-close aria-label="Close dialog">Close</button>
    <div class="dContent"></div>
  `;

  const content = ensureContentRoot(dialog);
  if (options.title) {
    const title = document.createElement('h5');
    title.className = 'dTitle';
    title.textContent = options.title;
    content.appendChild(title);
  }
  if (options.body) {
    const body = document.createElement('div');
    body.className = 'dBody';
    body.innerHTML = options.body;
    content.appendChild(body);
  }

  document.body.appendChild(dialog);
  return dialog;
};

/**
 * @param {DialogSource} source
 * @param {DialogOptions} [options]
 * @returns {HTMLDialogElement|null}
 */
const resolveDialog = (source, options = {}) => {
  if (source instanceof HTMLDialogElement) return source;

  if (typeof source === 'string') {
    const found = document.querySelector(source);
    if (found instanceof HTMLDialogElement) return found;
    return null;
  }

  if (source instanceof Event) {
    /** @type {HTMLElement|null} */
    const trigger = source.target?.closest(TRIGGER_SELECTOR);
    if (!trigger) return null;

    const targetSelector = options.target || trigger.dataset.target || trigger.getAttribute('href');
    if (typeof targetSelector === 'string') {
      const dialog = document.querySelector(targetSelector);
      if (dialog instanceof HTMLDialogElement) return dialog;
    }

    const created = createDialog({
      target: typeof targetSelector === 'string' ? targetSelector : undefined,
      title: trigger.dataset.title,
      body: trigger.dataset.body
    });
    trigger.dataset.target = `#${created.id}`;
    return created;
  }

  if (source instanceof Element) {
    const dialog = source.closest('dialog');
    if (dialog instanceof HTMLDialogElement) return dialog;
    if (source instanceof HTMLDialogElement) return source;
  }

  return options.target
    ? (typeof options.target === 'string'
      ? /** @type {HTMLDialogElement|null} */ (document.querySelector(options.target))
      : options.target)
    : null;
};

/**
 * @param {HTMLDialogElement} dialog
 * @param {HTMLElement|null} trigger
 * @param {string} key
 * @returns {string|undefined}
 */
const getOption = (dialog, trigger, key) => {
  const triggerValue = trigger?.dataset[key];
  if (triggerValue != null) return triggerValue;
  return dialog.dataset[key];
};

/**
 * @param {HTMLDialogElement} dialog
 * @param {HTMLElement|null} trigger
 * @param {DialogOptions} [options]
 * @returns {Promise<void>}
 */
const applyContent = async (dialog, trigger, options = {}) => {
  const externalContent = options.externalContent
    || getOption(dialog, trigger, 'externalContent')
    || getOption(dialog, trigger, 'content')
    || getOption(dialog, trigger, 'contentUrl');

  const contentElement = options.contentElement
    || getOption(dialog, trigger, 'contentElement')
    || getOption(dialog, trigger, 'contentSelector');

  const content = ensureContentRoot(dialog);

  if (externalContent) {
    content.setAttribute('aria-busy', 'true');
    const response = await fetch(externalContent);
    content.innerHTML = await response.text();
    content.removeAttribute('aria-busy');
    return;
  }

  if (contentElement) {
    const source = document.querySelector(contentElement);
    if (source) {
      content.innerHTML = /** @type {HTMLElement} */ (source).innerHTML;
    }
  }
};

/**
 * @param {HTMLDialogElement} dialog
 * @returns {void}
 */
const cleanupDialogListeners = dialog => {
  const listeners = dialogListeners.get(dialog);
  if (!listeners) return;
  dialog.removeEventListener('click', listeners.click);
  dialog.removeEventListener('close', listeners.close);
  dialog.removeEventListener('cancel', listeners.cancel);
  dialogListeners.delete(dialog);
};

/**
 * @param {DialogSource} source
 * @returns {void}
 */
const closeDialog = source => {
  const dialog = resolveDialog(source);
  if (!dialog) return;
  cleanupDialogListeners(dialog);
  if (dialog.open) dialog.close();
  dialog.hidden = true;

  const opener = /** @type {HTMLDialogElement & { opener?: HTMLElement }} */ (dialog).opener;
  opener?.focus();
};

/**
 * @param {HTMLDialogElement} dialog
 * @param {boolean} noEscape
 * @returns {void}
 */
const attachDialogListeners = (dialog, noEscape) => {
  cleanupDialogListeners(dialog);

  const listeners = {
    click: (event: Event) => {
      /** @type {Element|null} */
      const target = event.target;
      if (!target) return;
      const isCloseButton = !!target.closest('.dClose, .Dialog-Close, [data-dialog-close], .close-dialog');
      const isScrimClick = target === dialog;
      if (isCloseButton || isScrimClick) {
        closeDialog(dialog);
      }
    },
    close: () => {
      cleanupDialogListeners(dialog);
      dialog.hidden = true;
    },
    cancel: (event: Event) => {
      if (noEscape) {
        event.preventDefault();
      }
    }
  };

  dialogListeners.set(dialog, listeners);
  dialog.addEventListener('click', listeners.click);
  dialog.addEventListener('close', listeners.close);
  dialog.addEventListener('cancel', listeners.cancel);
};

/**
 * @param {DialogSource} source
 * @param {DialogOptions} [options]
 * @returns {Promise<HTMLDialogElement|null>}
 */
const openDialog = async (source, options = {}) => {
  /** @type {HTMLElement|null} */
  const trigger = source instanceof Event
    ? source.target?.closest(TRIGGER_SELECTOR)
    : null;

  const dialog = resolveDialog(source, options);
  if (!dialog) return null;

  const noEscape = isTrue(options.noEscape)
    || isTrue(getOption(dialog, trigger, 'noEscape'));

  await applyContent(dialog, trigger, options);

  /** @type {HTMLDialogElement & { opener?: HTMLElement }} */ (dialog).opener =
    trigger || /** @type {HTMLElement|null} */ (document.activeElement) || document.body;

  dialog.hidden = false;
  attachDialogListeners(dialog, noEscape);

  if (!dialog.open) {
    dialog.showModal();
  }

  return dialog;
};

/**
 * @param {ParentNode} [root]
 * @returns {void}
 */
const addGlobalClickListener = (root = document.body) => {
  root.addEventListener('click', event => {
    /** @type {Element|null} */
    const eventTarget = event.target;
    const trigger = eventTarget?.closest(TRIGGER_SELECTOR);
    if (!trigger) return;
    event.preventDefault();
    void openDialog(event);
  });
};

export default {
  create: createDialog,
  open: openDialog,
  close: closeDialog,
  addGlobalClickListener
};
