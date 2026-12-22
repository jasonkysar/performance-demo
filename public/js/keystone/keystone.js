import './_progress.js?v=1780257273388';
import expander from './_expander.js?v=1780257273388';
import dialog from './_dialog.js?v=1780257273388';
// import tooltip from './_tooltip.js?v=1780257273388';
// import conveyor from './_conveyor.js?v=1780257273388';
// import gallery from './_gallery.js?v=1780257273388';
// import indicators from './_indicators.js?v=1780257273388';
// import customSelect from './_custom-select.js?v=1780257273388';
// import progress from './_progress.js?v=1780257273388';
// import toast from './_toast.js?v=1780257273388';
import forms from './_forms.js?v=1780257273388';
import { disabled } from './_base.js?r=1';
import { animate } from './_animations.js?v=1780257273388';

if ( !document.startViewTransition ) document.startViewTransition = fn => fn();

window.ah = Object.assign(window.ah || {}, { 
  disabled, 
  dialog, 
  tooltip,
  expander,
  animate,
  progress,
  toast,
  forms, 
  customSelect,
  gallery,
  conveyor,
  indicators,
  keystone: {} 
});

const KS_ROOT = 'ah';
const KS_RE_INIT = /\s*[,\s]\s*/;
const KS_RE_HANDLER = /keystone\.init.*?\);?/gi;

function keystoneInit(element){
  let keystoneElement = element.closest('[data-keystone]'),
      initItems = (keystoneElement.dataset['keystone'] || '').split(KS_RE_INIT),
      onFocus = element.getAttribute('onfocus'),
      onEnter = element.getAttribute('onmouseenter'),
      onClick = element.getAttribute('onclick'),
      onFocusIn = element.getAttribute('onfocusin');
  if ( onFocus ) element.setAttribute('onfocus', onFocus.replace(KS_RE_HANDLER, ''));
  if ( onFocusIn ) element.setAttribute('onfocusin', onFocusIn.replace(KS_RE_HANDLER, ''));
  if ( onEnter ) element.setAttribute('onmouseenter', onEnter.replace(KS_RE_HANDLER, ''));
  if ( onClick ) element.setAttribute('onclick', onClick.replace(KS_RE_HANDLER, ''));
  initItems.forEach( component => {
    window[KS_ROOT][component](keystoneElement, 'handlerInit');
  });
}

let watched = [];
let allSelectors;

window.ah.keystone.addComponent = (component) => {
  watched.push(component);
  allSelectors = allSelectors ? component.selector : `${allSelectors},${component.selector}`;
}

window.ah.keystone.watch = () => {
  if ( window.ah.keystone.observer ) return;
  
  let timeoutId;
  const initComponents = () => {
    if ( !allSelectors ) return
    let elements = document.querySelectorAll(allSelectors);
    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      for (let j = 0; j < watched.length; j++) {
        const component = watched[j];
        if ( element.matches(component.selector) && !element[component.active] ) {
          component.init(element)
          continue;
        }
      }
    }
  }
  
  const callback = () => {
    clearTimeout(timeoutId);
    setTimeout(initComponents, 100);
  };

  window.ah.keystone.observer = new MutationObserver(callback);
  window.ah.keystone.observer.observe(document.body, { childList: true, subtree: true });
}


window.ah.dialog.addGlobalClickListener();
window.ah.keystone.addComponent({
  name: 'Tooltip',
  selector: '.tooltip:not(.tt-init)',
  active: '_tooltip',
  init: ah.tooltip.init
});

window.ah.keystone.addComponent({
  name: 'Expander',
  selector: 'html.is-mobile .Expander.m-discreet:not([open]), html.is-desktop .Expander.d-discreet:not([open])',
  active: '_expander',
  init: ah.expander.init
});

window.ah.keystone.watch();
