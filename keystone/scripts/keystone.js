import expander from './_expander.js?v=version';
import tabs from './_tabs.js?v=version';
import dialog from './_dialog.js?v=version';
import dropdown from './_dropdown.js?v=version';
import tooltip from './_tooltip.js?v=version';
import conveyor from './_conveyor.js?v=version';
import gallery from './_gallery.js?v=version';
import indicators from './_indicators.js?v=version';
import customSelect from './_custom-select.js?v=version';
import progress from './_progress.js?v=version';
import toast from './_toast.js?v=version';
import forms from './_forms.js?v=version';
import inputPin from './_input-pin.js?v=version';
import inputRange from './_input-range.js?v=version';
import quantity from './_quantity.js?v=version';
import { disabled } from './_base.js?v=version';
import { animate } from './_animations.js?v=version';

window.ah = Object.assign(window.ah || {}, { 
  disabled, 
  dialog,
  dropdown,
  tooltip,
  expander,
  tabs,
  animate,
  progress,
  toast,
  forms, 
  inputPin,
  inputRange,
  quantity,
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
  allSelectors = allSelectors ? `${allSelectors},${component.selector}` : component.selector;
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
window.ah.dropdown.addGlobalClickListener();
window.ah.keystone.addComponent({
  name: 'Tooltip',
  selector: '.Tooltip:not(.tt-init)',
  active: '_tooltip',
  init: ah.tooltip.init
});

window.ah.keystone.addComponent({
  name: 'Expander',
  selector: 'details.Expander',
  active: '_expander',
  init: ah.expander.init
});

window.ah.keystone.addComponent({
  name: 'Tabs',
  selector: '.Tabs',
  active: '_tabs',
  init: ah.tabs.init
});

window.ah.keystone.addComponent({
  name: 'Input-Pin',
  selector: '.Input-Pin',
  active: '_inputPin',
  init: ah.inputPin.init
});

window.ah.keystone.addComponent({
  name: 'Input-Range',
  selector: '.Input-Range',
  active: '_inputRange',
  init: ah.inputRange.init
});

window.ah.expander.init();
window.ah.tabs.init();
window.ah.keystone.watch();

