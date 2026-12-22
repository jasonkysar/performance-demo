import { setAttributes } from "./_utils.js?r=v3";
import { KeystoneItems } from "./_base.js?r=v3";

const STATES = ['off', 'progress', 'success', 'error']
const DEFAULT_TIME = 3000;

function setupProgress(el){
  el._keystone.progress = { 
    state: 'default', 
    label: el.getAttribute('aria-label') 
  }
}

function progress(...opts) {
  let elements = this, state, text, wait;
  if ( opts[0]?.state ) ({state, wait, text } = opts[0]);
  else {
    state = opts[0];
    if ( typeof opts[1] === 'string' ) text = opts[1];
    else if ( typeof opts[1] === 'number' ) wait = opts[1];
    if ( opts[2] && !wait ) wait = opts[2]; 
  }
  elements.forEach(button => {
    if ( !button._keystone.progress ) setupProgress(button);
     
    switch (state) {
      case 'progress':
        button.addEventListener('click', KeystoneItems.disabled);
        setAttributes(button, {
          "aria-busy": true,
          "aria-label": text || 'Loading',
          "aria-disabled": true
        });
        break;
      case 'success':
      case 'error':
        button.removeEventListener('click', KeystoneItems.disabled);
        setAttributes(button, {
          "aria-busy": false,
          "aria-label": text || button._keystone.progress.label,
          "aria-disabled": false
        });
        setTimeout(() => {
          this.progress('default')
        }, wait || DEFAULT_TIME);
        break;
      default:
        setAttributes(button, {
          "aria-busy": false,
          "aria-label": button._keystone.progress.label,
          "aria-disabled": false
        });
    }
    button._keystone.progress = button.dataset.state = state;
    let event = new CustomEvent('keystone.button.progress', { detail: state });
    button.dispatchEvent(new Event('keystone.button.progress'))
    // dispatch to keystone hub as well
  });
}

KeystoneItems.prototype.progress = progress;