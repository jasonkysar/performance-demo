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

const DIALOG_CONTAINER = document.body
const DIALOG_CLASS = 'Dialog';
const TRIGGER_SELECTOR = '.Dialog-Trigger, .dialog-trigger';
const DIALOG_LISTENERS = new WeakMap();
const RE_SELECTOR = /^[\.#]/gi;
const RE_NUMBER = /^-?[\d\.]+$/i

const DEFAULT_OPTIONS = {
  target: null,
  contentId: null,
  href: null,
  classes: null,
  type: null,
  content: null,
  body: null,
  title: null,
  footer: null,
  noEscape: false,
  noClose: false,
  noScrim: false,
  onOpen: null,
  onClose: null
}

let dialogCounter = 1000;
/**
 * @param {string|boolean|null|undefined} value
 * @returns {boolean}
 */
const isTrue = value => {
  if (typeof value === 'boolean') return value;
  return value === '' || value === 'true' || value === '1';
};

const standardize = value => {
  if ( RE_NUMBER.test(value) ) return +value;
  return ( value === 'true' || value === '' ) ? true : ( value === 'false' ? false : value );
}

const getDialogOpts = (...args) /* dialog, trigger, options */ => {
  return Object.assign({}, DEFAULT_OPTIONS, ...args.reduce( (acc, arg) => {
    if ( arg instanceof Element ) acc.push(arg.dataset);
    else if ( arg && typeof arg === 'object') acc.push(arg);
    return acc;
  }, []));
};

function initDialog(DialogEl, opts){
  let _dialog = DialogEl?.keystone?.dialog;
  if ( _dialog ) {
    DialogEl.keystone = DialogEl.keystone || {};
    _dialog = DialogEl.keystone.dialog || {};
  }
  _dialog.opts = opts;
  _dialog.el = DialogEl;
  _dialog.el = 
}

/**
 * @param   {HTMLDialogElement} dialog
 * @returns {HTMLElement}
 */
const getDialogContent = dialog => {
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
    : `dialog-${++dialogCounter}`;
  dialog.className = DIALOG_CLASS;
  dialog.hidden = true;
  dialog.innerHTML = `
    <button type="button" class="btn-close" data-dialog-close aria-label="Close dialog">Close</button>
    <div class="dContent"></div>
  `;

  const content = getDialogContent(dialog);
  if (options.title) {
    const title = document.createElement('h5');
    title.className = 'dTitle';
    title.textContent = options.title;
    content.appendChild(title);
  }
  if (options.body) {
    const body = document.createElement('div');
    body.className = 'dBody';
    body.innerHTML = ( RE_SELECTOR.test(options.body) ? 
        document.querySelector(options.body) :
        body.innerHTML = options.body) || ''; 
    content.appendChild(body);
  }

  DIALOG_CONTAINER.appendChild(dialog);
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
const loadContent = async (dialog, trigger, options = {}) => {
  const externalContent = options.externalContent
    || getOption(dialog, trigger, 'externalContent')
    || getOption(dialog, trigger, 'content')
    || getOption(dialog, trigger, 'contentUrl');

  const contentElement = options.contentElement
    || getOption(dialog, trigger, 'contentElement')
    || getOption(dialog, trigger, 'contentSelector');

  const content = getDialogContent(dialog);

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
      content.innerHTML = source.innerHTML;
    }
  }
};

/**
 * @param {HTMLDialogElement} dialog
 * @returns {void}
 */
const removeListeners = dialog => {
  const listeners = DIALOG_LISTENERS.get(dialog);
  if (!listeners) return;
  dialog.removeEventListener('click', listeners.click);
  dialog.removeEventListener('close', listeners.close);
  dialog.removeEventListener('cancel', listeners.cancel);
  DIALOG_LISTENERS.delete(dialog);
};

/**
 * @param {DialogSource} source
 * @returns {void}
 */
const closeDialog = source => {
  const dialog = resolveDialog(source);
  if (!dialog) return;
  removeListeners(dialog);
  if (dialog.open) dialog.close();
  dialog.hidden = true;;
  dialog.opener?.focus();
};

/**
 * @param {HTMLDialogElement} dialog
 * @param {boolean} noEscape
 * @returns {void}
 */
const addListeners = (dialog, noEscape) => {
  removeListeners(dialog);

  const listeners = {
    click: event => {
      const target = event.target;
      if (target) {
        const isCloseButton = !!target.closest('.btn-close, [data-dialog-close]');
        const isScrimClick = target === dialog;
        if (isCloseButton || isScrimClick) closeDialog(dialog);
      }
    },
    close: () => {
      removeListeners(dialog);
      dialog.hidden = true;
    },
    cancel: (event) => {
      if (noEscape) event.preventDefault();
    }
  };

  DIALOG_LISTENERS.set(dialog, listeners);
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
  const trigger = source instanceof Event
    ? source.target?.closest(TRIGGER_SELECTOR)
    : null;

  const dialog = resolveDialog(source, options);
  if (!dialog) return null;

  const noEscape = isTrue(options.noEscape)
    || isTrue(getOption(dialog, trigger, 'noEscape'));

  await loadContent(dialog, trigger, options);

  dialog.opener = trigger || document.activeElement || document.body;
  dialog.hidden = false;
  addListeners(dialog, noEscape);

  if (!dialog.open) {
    dialog.showModal();
    if ( document.activeElement?.matches('.btn-close')) {
      let active = document.activeElement
      active.blur();
      active.focus({ focusVisible: false });
    }

  }

  return dialog;
};

/**
 * @param {ParentNode} [root]
 * @returns {void}
 */
const addGlobalClickListener = (root = document.body) => {
  root.addEventListener('click', event => {
    const eventTarget = event.target;
    const trigger = eventTarget?.closest(TRIGGER_SELECTOR);
    if (trigger) {
      event.preventDefault();
      openDialog(event);
    }
  });
};

export default {
  create: createDialog,
  open: openDialog,
  close: closeDialog,
  addGlobalClickListener
};
