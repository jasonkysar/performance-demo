import { setAttributes, getElementFromThing, datasetToObject, focusInside, getScrollbarWidth, isHtmlString, isPlainObject, lockScroll } from "./_utils.js?v=1778428881956";

OVERLAY_DEFAULTS = {
  noEscape: false,
  closeButton: true,
  ready: false,
  showing: false,
  title: false
}

const CONTENT_CLASS = 'oContent';
const OVERLAY_CLASS = 'Overlay';
const BODY_CLASS = 'oBody';
const HEADER_CLASS = 'oHeader';

let overlayID = 1000;

// source can be a dialog, source can be an element, source can be contentId

class Overlay {
  constructor(opts){
    Object.assign(this, opts, OVERLAY_DEFAULTS);
    this.ready = false;
    this.showing = false;

    if ( opts.content ) {
      this.contentEl = document.createElement('div');
      this.contentEl.classList.add(CONTENT_CLASS);
      this.contentEl.innerHTML = opts.content;
    } else if ( opts.target ) {
      const targetEl = getElementFromThing(opts.target);
      if ( targetEl.tagName === 'DIALOG' ) {
        this.dialog = targetEl;
        this.contentEl = this.dialog.querySelector(`:scope .${CONTENT_CLASS}`);
      } else {
        if ( targetEl.classList.contains(CONTENT_CLASS) ) {
          this.contentEl = targetEl;
        } else {
          this.contentEl = document.createElement('div');
          this.contentEl.classList.add(CONTENT_CLASS);
          this.contentEl.appendChild(targetEl);
        }
      }
    } else if ( opts.contentId ) {
      this.contentLoaded = this.load(opts.contentId);
    } else if ( opts.url ) {
      this.contentLoaded = this.load(opts.url);
    } 

    if ( !this.dialog ) {
      this.dialog = document.createElement('dialog');
      
      this.dialog.innerHTML = 
        `<div class="${BODY_CLASS}">
          <div class="${HEADER_CLASS}">
            <h5>${opts.title}</h5>
          </div>
        </div>`;
    }
    setAttributes(this.dialog, {
      id: this.dialog.id || opts.id || `overlay-+${+overlayID}`,
      className: DIALOG_CLASS
    });

    this.bodyEl = this.dialog.querySelector(`:scope .${BODY_CLASS}`);
    (this.contentLoaded || Promise.resolve()).then(() => {
      this.bodyEl.appendChild(this.contentEl)
    });
    
    this.dialog.addEventListener('click', Overlay.closeHandler);
    
    if ( opts.noEscape ) {
      // this.dialog.addEventListener('keyup', Overlay.escapeHandler)
    }
  }
  
  static create = (opts) => {
    let options = Object.assign({}, OVERLAY_DEFAULTS, isPlainObject(opts) ? opts : {});
    if ( options.target ) {
      const target = getElementFromThing(options.target);
      if ( target ) {
        const overlayEl = target.classList.contains(OVERLAY_CLASS) ? target : target.closest(`.${OVERLAY_CLASS}`)
        if ( overlayEl._overlay ) return overlayEl._overlay;
      }
    }

    return new Overlay(options);
  }

  static escapeListener = event => {
    if ( event.key == 'Escape' ) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  set loading(value) {
    if (value === true) {
      loading = true// 
    } else {

    }
  }

  show() {
    this.beforeShow && this.beforeShow(this)
    this.dialog.show();
    this.showing = true;
    this.afterShow && this.afterShow(this);
  }

  hide(){
    this.beforeHide && this.beforeHide(this)
    this.dialog.hide();
    this.showing = false;
    this.afterHide && this.afterHide(this);
  }

  toggle(){
    this[this.showing ? 'hide' : 'show' ]();
    return this;
  }

  load(){
    this.loading = true;
    // fetch
  }

  update(opts) {
    if ( opts.contentId || opts.url ) {
      // make busy
      // update
    }
    
    else if ( opts.content ) {

    }

    if ( opts.title ) {
      // update this
    }
    
  }

  destroy(opts) {

  }
}

function handleOverlayTriggerClick(e) {
  const trigger = e.target.closest('.overlay-trigger,[data-overlay-target]');
  if ( trigger ) {
    if (!trigger._overlay || !trigger._overlay.ready ) {
      trigger._overlay = Overlay.create(datasetToObject(trigger.dataset, 'overlay'));
    }
    trigger._overlay.show();
    e.preventDefault();
  }
}

function addGlobalClickListener(){
  document.body.addEventListener('click', addGlobalClickListener);
}



