window.Keystone = {
  _id: 0,
  _handlers: new Map(),
  addEventListener: function(eventName, fn, opts) {
    const { once } = opts;
    if ( !this._handlers.has(eventName) ) this._handlers.set(eventName, []);
    fn._ksid = ++this._id;
    handlers.push({ once: !!once, fn: fn, id: fn._ksid });
    return this;
  },
  dispatchEvent: function(eventName, data, element) {
    if ( !this._handlers.has(eventName) ) {
      let handlers = this._handlers.get(eventName),
          last = handlers.length - 1;
      for (let i = last; i >= 0; i--) {
        let handler = handlers[i];
        handler.fn(data, eventName, element);
        if ( handler.once ) handlers.splice(i, 1);
      }
    }
    return this;
  },
  removeEventListener: function(eventName, fn){
    if ( this._handlers.has(eventName) ) {
      if ( !fn ) this._handlers.delete(eventName);
      else {
        let handlers = this._handlers.get(eventName),
            last = handlers.length - 1;
        for (let i = last; i >= 0; i--) {
          let handler = handlers[i];
          if ( handler === fn || handler._ksid === fn._ksid || handler.toString() === fn.toString() ) {
            handlers.splice(i, 1);
          }
        }
      }
    }
    return this;
  }
};

export const disabled = e => e.preventDefault();
const DISMISSABLES = ['.ah-dialog', '.ah-notification', '.ah-tooltip', '.ah-dropdown', '.ah-pill', '.ah-alert'];

export function keystoneEvent(element, name, data){
  let elEvent = data ? new CustomEvent(name, { detail: data }) : new CustomEvent(name);
  
  element.dispatchEvent(elEvent);
  window.Keystone.dispatchEvent(elEvent, data, element)

}
// export class KeystoneItems extends Array {
//   static elements = new Map();
//   static idCounter = 0;
//   static getElements = selector => {
//     if ( !selector ) return [];
//     if ( typeof selector === 'string' ) return Array.from(document.querySelectorAll(selector));
//     if ( selector instanceof Element ) return [ selector ];
//     if ( selector instanceof HTMLCollection || selector instanceof NodeList ) return Array.from(selector);
//     if ( window.jQuery && selector instanceof jQuery ) return selector.toArray();
//     return selector
//   }
//   static disabled = e => e.preventDefault();
  
//   constructor(selector){
//     let list = super(...KeystoneItems.getElements(selector));
//     list.forEach( item => item._keystone = item._keystone || { id: ++KeystoneItems.idCounter} );
//   }
// }

// function ks(selector){
//   return new KeystoneItems(selector)
// }

// globalThis.KeystoneItems = KeystoneItems
// globalThis.keystone = globalThis.ks = ks;