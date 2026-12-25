// TODO: Handle creating from a link and tying the link to the created modal. 
// TODO: cache the content el and the scrollbar width
// TODO: Load all dialogs in dialog container

import { getElementFromThing, focusInside, setAttributes, lockScroll, getScrollbarWidth } from "./_utils.js?v=1780257273388";

const DIALOG_ROOT = document.body;
const DIALOG_DEFAULTS = { modal: true, title: '', onEscape: true };
const DIALOG_CLOSE_ICON_URL = window.athome?.urls?.atHomeSvg ? window.athome.urls.atHomeSvg + '#close-icon' : '/images/ah-icons.svg#close-icon';

let dialogCounter = 1000;

const escapeBlocker = event => {
  // Should we check here to see if we're in an input or other valid escape el?
  if ( event.key == 'Escape' ) {
    event.preventDefault();
    event.stopPropagation();
  }
}

const create = settings => {
  const opts = Object.assign({}, DIALOG_DEFAULTS, settings);
  let dialogElement
  if ( opts.id ) {
    dialogElement = DIALOG_ROOT.querySelector(`:scope > #${opts.id}`)
  } else {
    opts.id = 'dialog-' + ++dialogCounter;
  }
  dialogElement = document.createElement('dialog');
  setAttributes(dialogElement, {
    'class': 'Dialog',
    'hidden': true,
    'id': opts.id,
    'aria-label': opts.title ? opts.title : false,
    'aria-modal': opts.modal
  });
  dialogElement.innerHTML = 
    `<button aria-label="close ${opts.title || "" } dialog" aria-controls=${opts.id} class="btn-close"></button>
    <div class="dContent">
      ${opts.title ? `<h5 class="dTitle">${opts.title}</h5>` : ''}
      ${opts.body ? `<div class="dBody"></div>` : ''}
    </div>`;  
  DIALOG_ROOT.appendChild(dialogElement);
  dialogElement._dialog = Object.assign(settings, {
    open: focusElement => open(dialogElement, focusElement),
    close: focusElement => close(dialogElement, focusElement)
  });
  return dialogElement;
}

/**
 * Closes a <dialog> element and restores focus to its opener.
 * Can be invoked by passing the dialog element directly, or by clicking within the dialog.
 * A click event will only close the dialog when the target matches one of:
 *  - An element with `.ah-dialog-close`
 *  - An element with `.close-dialog`
 *  - The dialog scrim itself (when `data-scrim-close` is not `'false'`)
 * @param {Event|Thing} arg - A click {@link Event} dispatched from within the dialog, or a direct reference/selector for the dialog.
 * @param {Thing} [focusElement] - Element (or selector) to focus after closing; defaults to the dialog opener if available.
 * @returns {boolean|void} Returns {@code false} if the click was not a valid closer; otherwise no return value.
 */
const close = (arg, focusElement) => {
  let dialog, target, validCloser;
  if ( arg instanceof Event ) {
    dialog = arg.currentTarget;
    target = arg.target;

    validCloser = arg.type == 'close' || target.closest('.btn-close,[data-dialog-close]') || target.classList.contains('btn-close') ||
                  ( dialog.dataset.scrimClose !== 'false' && target === dialog );
  } else {
    dialog = getElementFromThing(arg);
    validCloser = dialog?.matches('.Dialog');
  } 

  if ( !validCloser ) return false;
  // A programmatic close also queues a close event. Restore focus only once.
  if (arg?.type === 'close' && dialog.open) return;
  dialog.removeEventListener('close', close);
  dialog.close();
  dialog.setAttribute('hidden', '');
  dialog.opener = getElementFromThing(focusElement || dialog.opener);
  dialog.opener && dialog.opener.focus();
  dialog.removeEventListener('click', close);
  if ( dialog.dataset.noEscape ) {
    document.removeEventListener('keydown', escapeBlocker);
  }
  lockScroll(false);
}

const pendingContentLoads = new WeakMap();

/**
 * Lazily loads dialog content either by OCAPI (by id) or via `fetch(url)`.
 * Adds `is-loading` and `is-loaded` CSS classes and manages `aria-busy` on the content container.
 * @param {DialogEl} dialog - The dialog element whose content should be loaded.
 * @param {{id?: string, url?: string}} opts - Options for loading content. If `url` is provided, the URL is fetched; if `id` is provided, hook for OCAPI fetch.
 * @returns {Promise<void>|undefined} A promise when fetching by URL; otherwise `undefined`.
 */
const contentLoader = (dialog, opts) => {
  if (opts.id || !opts.url) return;
  if (pendingContentLoads.has(dialog)) return pendingContentLoads.get(dialog);

  dialog.classList.add('is-loading');
  const content = dialog.querySelector(':scope .dContent');
  content.setAttribute('aria-busy', 'true');
  const request = fetch(opts.url)
    .then(async response => {
      if (!response.ok) throw new Error(String(response.status));
      const html = await response.text();
      content[html.includes('dContent') ? 'outerHTML' : 'innerHTML'] = html;
      dialog.classList.add('is-loaded');
      if (dialog.id === 'zip-dialog' || dialog.id === 'your-store-dialog') {
        const file = dialog.id === 'zip-dialog' ? 'zip-modal.html' : 'your-store-modal.html';
        window.monitor?.push({ text: `${file} loaded`, group: 'partials' });
      }
    })
    .catch(() => {
      content.textContent = 'Could not load this dialog. Close and reopen to retry.';
    })
    .finally(() => {
      content.removeAttribute('aria-busy');
      dialog.classList.remove('is-loading');
      pendingContentLoads.delete(dialog);
    });
  pendingContentLoads.set(dialog, request);
  return request;
}

/**
 * Opens a dialog and optionally loads content on first open.
 * If called as an event handler, `event.target` is treated as the opener and may supply:
 *  - `data-target` (dialog id), `data-content` (URL), or `data-content-id` for lazy loading.
 * @param {Event|string|DialogEl} event - A click {@link Event}, a CSS selector string, or a direct dialog element reference.
 * @param {Thing} [focusAfter] - Element to treat as the opener/focus return target when closing.
 * @returns {void}
 */
const open = async (event, focusAfter) => {
  let dialog, 
      opener = event?.target?.closest('.dialog-trigger'),
      content,
      contentReady; 

  dialog = event instanceof Element ? event : document.querySelector( typeof event === 'string' ? event : `${opener?.dataset?.target || 'noop'}`); 
  content = dialog.querySelector(':scope .dContent');
  // body = dialog.querySelector(':scope .dBody');
  if ( (opener?.dataset.content || opener?.dataset.contentId) && !dialog.classList.contains('is-loaded') ) {
    contentReady = contentLoader(dialog, { id: opener.dataset.contentId, url: opener.dataset.content });
  } else {
    contentReady = Promise.resolve(true);
  }
  // TODO: Add class for stable scrollbar if scrollbar exists
  if ( !dialog.classList.contains('Dialog')) {
    let closest = dialog.closest('.Dialog');
    if ( closest ) dialog = closest;
    else {
      create({
        
      })
    }
  }

  dialog.removeAttribute('hidden');
  dialog.opener = focusAfter || opener || document.activeElement || document.body;
  lockScroll(true);
  dialog.showModal();
  Promise.resolve(contentReady).then( () => {
    if (!dialog.open) return;
    content = dialog.querySelector('.dBody') || dialog.querySelector('.dContent');
    dialog.style.setProperty('--dialog-sb-width', `${getScrollbarWidth(content)}px`)
    focusInside(dialog);
    if ( document.activeElement?.matches('.btn-close')) {
      let active = document.activeElement
      active.blur();
      active.focus({ focusVisible: false });
    }
    // TODO: if first focusable element is the close button, then use element.focus({ focusVisible: true });
    // let content = dialog.querySelector(':scope .ah-dialog-content');
    // if ( !content || !focusInside(content) ) {
    //   dialog.focus();
    // }
  });
  dialog.addEventListener('click', close);
  dialog.addEventListener('close', close);
  if ( dialog.dataset.noEscape ) {
    document.addEventListener('keydown', escapeBlocker);
  }
}

const load = async (opts) => {
  return fetch(opts);
}

/**
 * Adds a delegated click listener that opens dialogs for elements with `.dialog-trigger`.
 * The listener reads `data-target`, `data-content`, and `data-content-id` from the clicked trigger.
 * @param {ParentNode} [root=document.body] - Root to attach the delegated click listener to.
 * @returns {void}
 */
const addGlobalClickListener = (root = DIALOG_ROOT) => {
  root.addEventListener('click', e => {
    const btn = e.target.closest('.dialog-trigger');
    if ( btn ) {
      open(e, btn);
      e.preventDefault();
    }
  });
}

/**
 * Dialog utilities.
 * @namespace dialog
 * @property {(event: Event|string|DialogEl, focusAfter?: Thing) => void} open - Open a dialog, optionally lazy-loading content.
 * @property {(arg: Event|Thing, focusElement?: Thing) => (boolean|void)} close - Close a dialog and restore focus to opener.
 * @property {(root?: ParentNode) => void} addGlobalClickListener - Install a delegated trigger listener.
 */
export default { open, close, addGlobalClickListener };


// <button class="btn secondary" data-content-id="about-us" data-title="About Us">About Us</button>
