DEFAULT = {
  name: '',
  init: () => {},
  destroy: () => {},
}

const BASIC_HANDLERS = ['init', 'destroy', 'on', 'off'];
let keystoneComponents = [];

class KeystoneComponent {
  constructor(name, handlers){
    this.name = name;
    this.eventHandlers = new Map();
    if ( handlers ) registerHandlers(handlers);
    keystoneComponents.push(this);
  }
  registerHandlers(handlers){
    for (let key in handlers) {
      this[key] = handlers[key];
    }
  }
  on(event, callback) {
    if ( !this.eventHandlers[event] ) this.eventHandlers[event] = [];
    this.eventHandlers[event].push(callback);
  }
  off(event, callback){
    let found = this.eventHandlers[event].findIndex( cb => cb === callback);
    if ( found ) this.eventHandlers[event].splice(found, 1);
  }
  trigger(event){
    this
  }
}

export const createKeystoneComponent = (name, handlers) => {
  let existingComponent = keystoneComponents.find( kc => kc.name === name );
  return existingComponent ? existingComponent : KeystoneComponent(name, handlers);
}

