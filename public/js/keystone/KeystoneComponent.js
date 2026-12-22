
const isURL = str => (str = str.trim()) && (str.startsWith('/') || str.endsWith('.html'));
const isHTML = str => (str = str.trim()) && str.startsWith('<') && str.endsWith('/>');
const isSelector = str => /^(?:\.|#|\[data)/i.test(str);

const Keystone = [];

class KeystoneComponent {
  static componentRegistry = new Map();
  static eventIds = 0;
  static componentIds = 0;

  constructor(componentName, element){
    this.element = element;
    this.element[componentName] = this
    this.handlers = new Map();
    KeystoneComponent.componentRegistry.set(componentName, this);
  }

  trigger(eventName, details){
    const eventHandlers = this.handlers.get(eventName);
    const event = data ? new CustomEvent(eventName, { details }) : new CustomEvent(eventName);
    this.element.dispatchEvent(event);
    if ( eventHandlers && eventHandlers.length ) {
      eventHandlers.forEach( handler => handler.call( this, details, this.element );
    }
    return this;
  }

  on(eventName, callback) {
    callback._ksid = callback._ksid || ++KeystoneComponent.eventIds;
    let eventHandlers = this.handlers.get(eventName);
    if ( !eventHandlers ) this.handlers.set(eventName, [ callback ])
    else eventHandlers.push(callback);
    return this;
  }

  one(eventName, callback) {
    const oneCallback = detail => {
      callback(detail);
      this.off(eventName, oneCallback);
    };
    oneCallback = callback._ksid || ++KeystoneComponent.eventIds;
    callback = oneCallback._ksid;
    return this.on(eventName, oneCallback);
  }
  
  off(eventName, callback) {
    if ( eventName === '*') this.handlers.clear();
    else if ( !callback || callback === '*' ) this.handlers.delete(eventName);
    else {
      let eventHandlers = this.handlers.get(eventName);
      if ( eventHandlers ) {
        let stringified;
        for (let i = eventHandlers.length - 1; i >= 0; i--) {
          const handler = eventHandlers[i];
          if ( handler === callback || handler._ksid === callback._ksid ) {
            eventHandlers.splice(i, 1);
          } else {
            if ( !stringified ) stringified = callback.toString();
            if ( stringified === handler.toString() ) eventHandlers.splice(i, 1);
          }
        }
      }
    }
    return this;
  }
}

export default KeystoneComponent;

class DialogTriggerComponent extends KeystoneComponent {
  static defaultOptions = {};

  static addGlobalClickListener(root = document.body){
    root.addEventListener('click', e => {
      let btn = e.target.closest('.dialog-trigger');
      if ( !btn ) return;
      e.preventDefault();
      DialogTriggerComponent(btn);
    });
  }

  constructor(el, opts){
    this.dialog = null
    this.triggerEl = el;
    this.triggerEl.addEventListener(this.showHandler);
  }

  showHandler(event){
    if ( !this.dialog ) {
      let dialogSelector = this.triggerEl.dataset['dialog'];
      let dialogEl = document.querySelector(dialogSelector);
      if ( dialogEl && !dialogEl._dialog ) {
        this.dialog = DialogComponent(dialogEl, {
          triggerEl: this.triggerEl,
          remoteUrl: this.triggerEl.dataset.remoteUrl,
          remoteId: this.triggerEl.dataset.remoteID
        });
      }
    }
    this.dialog.show();
  }
}

class DialogComponent extends KeystoneComponent {
  static defaultOptions = {};
  static ROOT = document.body;

  static addGlobalEventListener(root = document.body){
    root.addEventListener('click', e => {
      let btn = e.target.closest('.dialog-trigger');
      if ( !btn ) return;
      e.preventDefault();
      DialogComponent(btn);
    });
  }
  
  static createDialog(options){
    const opts = Object.assign({}, DialogComponent.defaultOptions, options);
    let dialogElement
    if ( opts.id ) {
      dialogElement = DialogComponent.ROOT.querySelector(`:scope > #${opts.id}`)
    } else {
      opts.id = 'dialog-' + ++KeystoneComponent.componentIds;
    }
    if ( !dialogElement ) {
      dialogElement = document.createElement('dialog');
      setAttributes(dialogElement, {
        'class': 'ah-dialog',
        'hidden': true,
        'id': opts.id,
        'aria-label': opts.title ? opts.title : false,
        'aria-modal': opts.modal
      });
      dialogElement.innerHTML = 
        `<button aria-label="close ${opts.title} dialog" aria-controls="${opts.id}" class="ah-dialog-close">
          <svg class="icon"><use xlink:href="/images/ah-icons.svg#close-icon"></use></svg>
        </button>
        <div class="ah-dialog-content">
          ${opts.title ? `<h5 class="ah-dialog-title">${opts.title}</h5>` : ''}
          ${opts.body ?  `<div class="ah-dialog-body"></div>` : ''}
        </div>`;
      DialogComponent.ROOT.appendChild(dialogElement);
    }
    if ( !dialogElement._dialog ) {
      dialogElement._dialog = new DialogComponent(options);
    }
    return dialogElement;
  }

  constructor(options) {
    // TODO: Fix
    this.loaded = false;
    this.created = false;

    if ( arg instanceof Event ) {
      const opener = arg.target;
      if ( opener.dataset.content ) {

      }
    }
    if ( element.classList.contains('dialog-trigger') ) {
      event instanceof Element ? event : document.querySelector( typeof event === 'string' ? event : `${opener?.dataset?.target || 'noop'}`);
    }

    this.on('open', e => this.open(e));
    this.on('close', e => this.close(e));
  }

  open(event, focusAfter) {
    let dialog, 
        opener = event?.target, 
        contentReady;
  
    dialog = event instanceof Element ? event : document.querySelector( typeof event === 'string' ? event : `${opener?.dataset?.target || 'noop'}`); 
    
    if ( (opener?.dataset.content || opener?.dataset.contentId) && !dialog.classList.contains('is-loaded') ) {
      contentReady = contentLoader(dialog, { id: opener.dataset.contentId, url: opener.dataset.content });
    } else {
      contentReady = Promise.resolve(true);
    }
  
    if ( !dialog.classList.contains('ah-dialog')) {
      let closest = dialog.closests('.ah-dialog');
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
    contentReady.then( () => {
      let content = dialog.querySelector(':scope .ah-dialog-content');
      if ( ! content || !focusInside(content) ) {
        focusInside(content);
      }
    });
    dialog.addEventListener('click', close);
    dialog.addEventListener('close', close);
  }

  attachListeners(){
    
  }

  removeListeners(){

  }
  
  create(options) {
    const opts = Object.assign({}, DIALOG_DEFAULTS, options);
    const fragment = document.createElement('div');
    opts.id = opts.id || uuid++;
    
    fragment.innerHTML = 
      `<div class="${DIALOG_CLASS}" hidden="true" id="${opts.id}" 
        ${opts.title ? `aria-label="${opts.title}"` : ''}
        ${opts.modal ? `aria-modal="${opts.modal}"` : ''}
        <button class="ah-dialog-close" aria-label="close ${opts.title || ''} dialog" aria-controls=${opts.id}>
          <svg class="icon"><use xlink:href="${window.athome.urls.atHomeSvg}#close-icon"></use></svg>
        </button>
        <div class="ah-dialog-content">
          ${opts.title ? `<h5 class="ah-dialog-header">${opts.title}</h5>` : ''}
          <div class="ah-dialog-body">${opts.body || ''}</div>
          ${opts.footer ? `<div class="ah-dialog-footer">${opts.footer}</div>` : ''}
        </div>
      </div>`;
    return fragment.firstElementChild;
  }

  update(options){

  }

  destory(options){

  }
}

Keystone.dialog = (element, options)=> element._dialog || new DialogComponent(element, options);

// Usage:
// Keystone.dialog(el).open();
// Keystone.dialog('<div class="thing">This is the modal innards</div>').open();
// Keystone.dialog('.my-dialog').open();
// Keystone.dialog('/content.html').open();

function determineTarget(arg){
  const el;
  if ( arg instanceof DialogComponent ) return arg;
  
  if ( arg instanceof Element ) el = arg;
  else if ( arg instanceof Event ) {
    if ( arg?.target?._dialog ) return arg.target._dialog;
    if ( arg.classList.contains('dialog-trigger') ) {
      if ( arg.dataset.target ) {
        el = document.querySelector(arg.dataset.target);
      } else if ( arg.dataset.content ) {
        el = DialogComponent.create({ body: `<div class="loader"></div>` });
        Keystone.dialog(el)

        // Get this updeted
      }
    }
  } else if ( typeof arg === 'string' ) {
    if ( isHTML(arg) ) {
      const temp = document.createElement('div');
      temp.innerHTML = arg;
      el = temp.firstElementChild;
    } else if ( isSelector(arg) ) {
      el = document.querySelector(arg);
    }
  } else if ( )
  return DialogComponent(arg);
}

/* Simplest version: open close
/* Next version

