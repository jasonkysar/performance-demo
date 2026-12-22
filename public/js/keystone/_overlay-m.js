// TODO: Make sure there's a lookup of Overlays so we're not recreating.  URLs is a tough nut.

import { isSelector, setAttributes, getElementFromThing, datasetToObject, focusInside, getScrollbarWidth, isHtmlString, isPlainObject, lockScroll } from "./_utils.js?v=1780257273388";

const OVERLAY_DEFAULTS = {
  escape: true,
  closeButton: true,
  closeOutside: true,
  ready: false,
  showing: false,
  title: false
}

let overlayElements = {
  wrapper: { cls: 'Overlay-Wrapper' },
  dialog: { tag: 'DIALOG', cls: 'Overlay', parent: 'wrapper' },
  body: { cls: 'oBody', parent: 'dialog', place: 'afterbegin' },
  content: { cls: 'oContent', parent: 'body' },
  header: { tag: 'H5', cls: 'oHeader', parent: 'content', place: 'afterbegin' },
  footer: { cls: 'oFooter', parent: 'content', place: 'beforeend' },
  close: { tag: 'BUTTON', cls: 'btn-close', parent: 'dialog', place: 'beforeend' }
}

const BODY_CLASS = 'oBody';
const CONTENT_CLASS = 'oContent';
const HEADER_CLASS = 'oHeader';
const OVERLAY_CLASS = 'Overlay';
const CLOSE_SELECTOR = '.btn-close,[data-overlay-close]';
const OVERLAY_WRAPPER_CLASS = 'Overlay-Wrapper';
let overlayId = 1000;
let overlayWrapper;

// source can be a dialog, source can be an element, source can be contentId

// Private Methods
const noEscapeHandler = event => {
  if ( event.key == 'Escape' ) {
    event.preventDefault();
    event.stopPropagation();
  }
}

const getOverlayWrapper = () => {
  if ( !overlayWrapper ) {
    overlayWrapper = document.querySelector(`.${OVERLAY_WRAPPER_CLASS}`) || document.createElement('div');
    overlayWrapper.classList.add(OVERLAY_WRAPPER_CLASS);
    if ( overlayWrapper !== document.body ) document.body.appendChild(overlayWrapper);
  }
  return overlayWrapper;
}

const closeHandler = event => {

}

const createPart = (overlay, name, inner) => {
  const oe = overlayElements[name];
  const elProp = `${name}El`;
  const innards = inner ? getElementFromThing(inner) : null;
  let el = overlay[elProp] || el.parent.querySelector(`.${oe.cls}`);

  if ( !el ) {
    const parentProp = `${oe.parent}El`;
    if ( oe.parent && !overlay[parentProp] ) createPart(overlay, oe.parent);
    el = document.createElement(oe.tag || 'DIV');
    el.className = oe.cls;
    overlay[parentProp].insertAdjacentElement(oe.place || 'afterbegin', el);
  }

  if ( innards ) {
    if ( innards.classList.contains[oe.cls] ) {
      el.replaceChildren(...innards.childNodes)
    } else {
      el.replaceChildren(innards);
    }
  }

  overlay[elProp] = el;
}

const deletePart = (overlay, name) => {
  const oe = overlayElements[name];
  const part = overlay[`${oe.name}El`] || overlay.dialog.querySelector(`:scope > .${oe.cls}`);
  part?.remove();
}


class OtherOverlay {
  #title;
  #content;
  constructor(opts) {
    Object.assign(this, opts, OVERLAY_DEFAULTS);
    
    if ( this.target ) {
      let targetEl = getElementFromThing(this.target, true);
      if ( targetEl === 'DIALOG' ) {
        this.dialog = this.target;
      } else {
        createPart(this, 'dialog');
        this.content = targetEl || this.content;
        if ( this.closeButton ) createPart(this, 'close');
        if ( this.title ) this.title = this.title;
      }
      this.ready = Promise.resolve();
    } else {
      if ( this.contentId ) this.ready = this.load('contentId');
      else if ( this.url ) this.ready = this.load('url');
      else {
        // Maybe let this pass to build a overlay shell;
        throw new Error('no content for the overlay');
      }
    }

    this.ready.then( result => {
      if ( result ) {
        if ( result instanceof Element ) {
          if ( result.classList.contains('Overlay') ) {
            this.dialog = result;
          } else {
            createPart(this, result.classList.contains('oBody') ? 'body' : 'content', result);
          } 
        } else if ( typeof result === 'string' ) {
          this.content = result;
        } else if ( result.content ) {
          this.content = result.content;
          this.title = result.title || this.title === false ? null : this.title;
        }
      }
      this.setElements();
    });
  }

  set title(title) {
    this.#title = title;
    if ( !title ) deletePart('header');
    else createPart(this, 'header', title);
  }

  set content(content) {
    this.#content = content;
    if ( !content ) deletePart('content');
    else createPart(this, 'content', content);
  }

  async load(source, type = 'url'){
    this.loading = true;
    source = type === 'contentId' ? `something/${source}?ajax=true` : source;
    
    const response = await fetch(source);
    if (!response.ok) throw new Error(`Overlay fetch error! status: ${response.status}`);
    const contentType = response.headers.get('Content-Type');
    if (contentType && contentType.includes('application/json')) {
      const JSON = await response.json();
      // if ( JSON.content ) this.content = JSON.content;
      // if ( JSON.title ) this.title = JSON.title;
      return { content: JSON.content, title: JSON.title };
    } else if (contentType && contentType.includes('text/html')) {
      const htmlString = await response.text();
      return getElementFromThing(htmlString, true);
    } 
  }

  open(){}
  
  close(arg, focusEl) {
    if ( arg instanceof Event ) {
      const valid = arg.type === 'close' || arg.target.closest(CLOSE_SELECTOR) || ( this.closeOutside && arg.target === this.dialog );
      if ( !valid ) return false
    }
    this.beforeHide && this.beforeHide(this)
    this.dialog.close();
    this.dialog.setAttribute('hidden', '');
    this.opener = ( typeof focusEl === 'string' ? getElementsFromThing(focusEl) : focusEl ) || this.opener;
    this.opener && this.opener.focus();
    this.setHandlers(false);
    lockScroll(false);
    this.showing = false;
    this.afterHide && this.afterHide(this);
  }

  static close(el, focusEl){
    let target = getElementFromThing(el);
    if ( target ) target?.closest(OVERLAY_CLASS)?._overlay.close({ type: 'close' }, focusEl);
  }
}

class Overlay {
  constructor(opts){
    Object.assign(this, opts, OVERLAY_DEFAULTS);
    this.ready = false;
    this.showing = false;
    let targetEl = typeof this.target === 'string' ? getElementFromThing(this.target, true) : this.target;
    if ( targetEl && targetEl instanceof Element ) {
      if ( targetEl.tagName === 'DIALOG' ) { // OVERLAY_CLASS check instead?
        this.dialog = targetEl;
        this.setElements()
      } else {
        this.createDialogElement();
        this.setContent(targetEl);
      }
    } else if ( this.contentId || this.url ) {
      this.createDialogElement();
      this.load(this.contentId || this.url ).then(() => {
        this.setTitle(this.title);
        this.setContent(this.content || this.targetEl);
        this.contentEl.setAttribute('aria-busy', '');
      });
    } else {
      console.warn('Overlay failed to create.  No target, content id or URL');
    }

    this.dialog.addEventListener('click', this.close);
    if ( !this.escape ) {
      this.dialog.addEventListener('keydown', noEscapeHandler);
    }
    
    this.dialog._overlay = this;
    getOverlayWrapper().append(this.dialog);
    this.show();
  }

  setHandlers = (state) => {
    state = state !== undefined ? state : !this.listening;
    if ( state === this.listening ) return;
    const method = state ? 'addEventListener' : 'removeEventListener';
    this.dialog[method]('click', this.close);
    if ( !this.escape ) this.dialog[method]('keydown', noEscapeHandler);
    this.listening = state;
  }

  close(arg, focusElement) {
    let dialog, target, validCloser, overlay;
    if ( arg instanceof Event ) {
      dialog = arg.currentTarget;
      target = arg.target;
      validCloser = arg.type === 'close' || target.closest(CLOSE_SELECTOR) ||
                    ( dialog?._overlay?.closeOutside !== 'false' && target === dialog );
    } else {
      dialog = getElementFromThing(arg);
      validCloser = dialog?.matches(`.${OVERLAY_CLASS}`);
    } 
    if ( !validCloser ) return false;
    overlay = dialog._overlay;
    dialog.close();
    dialog.setAttribute('hidden', '');
    overlay.opener = getElementFromThing(focusElement || dialog.opener);
    overlay.opener && dialog.opener.focus();
    dialog.removeEventListener('click', close);
    if ( !overlay.noEscape ) {
      document.removeEventListener('keydown', noEscapeHandler);
    }
    lockScroll(false);
  }

  show() {
    this.beforeShow && this.beforeShow(this);
    this.setHandlers(true);
    this.dialog.showModal();
    this.showing = true;
    this.afterShow && this.afterShow(this);
  }

  hide(){
    this.beforeHide && this.beforeHide(this)
    this.dialog.close();
    this.setHandlers(false)
    this.showing = false;
    this.afterHide && this.afterHide(this);
  }

  toggle(){
    this[this.showing ? 'hide' : 'show' ]();
    return this;
  }

  createDialogElement(el){
    this.dialog = el ? el : document.createElement('dialog');
    this.dialog.className = `Overlay${this.type ? ` ${this.type}` : ''}`;
    this.dialog.id = this.dialog.id || this.id || `overlay-${++overlayId}`

    if ( this.closeButton ) {
      this.dialog.insertAdjacentHTML('afterbegin', '<button aria-label="close dialog" class="btn-close"></button>');
    }

    this.bodyEl = document.createElement('div');
    this.bodyEl.classList.add(BODY_CLASS);
    this.dialog.appendChild(this.bodyEl);

    this.contentEl = document.createElement('div');
    this.contentEl.classList.add(CONTENT_CLASS);
    this.bodyEl.appendChild(this.contentEl);
  }

  setTitle(title){
    this.title = title;
    if ( !this.titleEl ) {
      this.titleEl = document.createElement('h5');
      this.titleEl.classList.add(HEADER_CLASS);
      this.bodyEl.insertAdjacentElement('afterbegin', this.titleEl)
    }
    if ( !this.title && this.titleEl.parentElement ) {
      this.titleEl.remove();
    } else {
      this.titleEl.innerHTML = this.title;
    }
    return this.titleEl;
  }

  
  // selector, html, element, text
  setContent(content){
    if ( !this.contentEl ) {
      this.contentEl = document.createElement('div');
      this.contentEl.classList.add(CONTENT_CLASS);
    }
    if ( !content ) {
      this.contentEl.innerHTML = '';
    } else {
      if ( content instanceof Element ) {
        if ( content.classList.contains(CONTENT_CLASS)) {
          this.contentEl.replaceWith(content);
          this.contentEl = content;
        } else {
          this.contentEl.replaceChildren(content);
        }
      } else if ( isSelector(content) ) {
        this.contentEl.replaceChildren(document.querySelector(content) || '');
      } else {
        this.contentEl.innerHTML = content;
      }
    }
  }

  setElements(){
    this.bodyEl = this.dialog.querySelector(':scope > .oBody');
    this.closeEl = this.dialog.querySelector(':scope > .btn-close');
    this.contentEl = this.bodyEl?.querySelector(':scope > .oContent');
    this.headerEl = this.bodyEl?.querySelector(':scope > .oHeader');
  }

  async load(source, type){
    this.loading = true;
    if ( this.contentId ) {
      // resolve URL and then do the fetch.
    } else if ( this.url ) {
      const response = await fetch(this.url);
      if (!response.ok) throw new Error(`Overlay fetch error! status: ${response.status}`);

      const contentType = response.headers.get('Content-Type');
      if (contentType && contentType.includes('application/json')) {
        const JSON = await response.json();
        if ( JSON.content ) this.content = JSON.content;
        if ( JSON.title ) this.title = JSON.title;
        return { content: JSON.content, title: JSON.title };
      } else if (contentType && contentType.includes('text/html')) {
        const htmlString = await response.text();
        const fetchedContent = getElementFromThing(htmlString, true);
        let oBody = fetchedContent.querySelector(':scope .oBody');
        if ( oBody ) {
          this.bodyEl.replaceWith(oBody);
          this.setElements();
        } else {
          this.content = fetchedContent;
        }
      } 
    }
  }

  update(opts) {
    if ( opts.contentId || opts.url ) {
      this.url = opts.url;
      this.contentId = opts.contentId;
      this.load(this.contentId || this.url ).then(() => {
        if ( this.title ) this.setTitle(this.title);
        this.setContent(this.content || this.targetEl);
        this.contentEl.setAttribute('aria-busy', '');
      });
    } else if ( opts.content ) {
      this.setContent(opts.content);
    }

    if ( opts.title ) {
      this.setTitle(opts.title);
    }
  }

  destroy(opts) {
    this.setHandlers(false);
    this.dialog.parentElement.removeChild(this.dialog);
  }

  static init = opts => {
    if ( opts.target ) {
      const target = getElementFromThing(opts.target);
      if ( target ) {
        const overlayEl = target.classList.contains(OVERLAY_CLASS) ? target : target.closest(`.${OVERLAY_CLASS}`)
        if ( overlayEl && overlayEl._overlay ) return overlayEl._overlay;
      }
    }
    return new Overlay(opts);
  }
}

function handleOverlayTriggerClick(e) {
  const trigger = e.target.closest('.Overlay-Trigger,[data-overlay-target]');
  if ( trigger ) {
    if (!trigger._overlay ) {
      trigger._overlay = Overlay.init(datasetToObject(trigger.dataset, 'overlay'));
    }
    trigger._overlay.show();
    e.preventDefault();
  }
}

function addGlobalClickListener(){
  document.body.addEventListener('click', handleOverlayTriggerClick);
}

addGlobalClickListener()

