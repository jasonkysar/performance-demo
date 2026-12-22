// TODO: type: info, alert; dir: from top, from bottom, from right
import { setAttributes, getElementFromThing, timeToMs, isPlainObject } from "./_utils.js?r=v3";
import { animate } from "./_animations.js?r=v3";

const DEFAULT_OPTIONS = { showClose: true, duration: 3000, importance: 'normal' };
const CLOSE_CLASS = 'btn-close';
const CONTENT_CLASS = 'tContent';

let toastCounter = 0;
let toastWrapper;

function create(){
  let opts = Object.assign({}, DEFAULT_OPTIONS, isPlainObject(arguments[0]) ? arguments[0] : { content: arguments[0] } );  
  opts.duration = timeToMs( arguments[1] !== undefined ? arguments[1] : opts.duration );
  opts.contentEl = getElementFromThing(opts.content, true);  
  if ( !opts.content ) return null;
  const toast = document.createElement('div');
  toast.classList.add('Toast');
  if ( opts.type ) toast.className+= ` ${opts.type}`;
  setAttributes(toast, {
    'role': 'status',
    'aria-live': opts.importance === 'high', 'assertive' : 'polite',
    'aria-atomic': 'true'
  });

  if ( opts.showClose ) {
    toast.classList.add('has-close');
    opts.closeButton = document.createElement('button');
    opts.closeButton.classList.add(CLOSE_CLASS);
    opts.closeButton.setAttribute('aria-label', 'Close notification');
    opts.closeButton.addEventListener('click', hide )
    toast.appendChild(opts.closeButton);
  }

  const content = document.createElement('div');
  content.classList.add(CONTENT_CLASS);
  content.appendChild(opts.contentEl);
  toast.appendChild(content);

  toast._toast = opts;
  opts.el = toast;
  opts.hide = () => hide(toast);
  opts.show = () => show(toast);
  return opts;
}

function show(toast){
  const cfg = toast._toast;
  toast.style.viewTransitionName = `toast-${toastCounter++}`;
  toast.addEventListener('mouseenter', mouseEnterHandler);
  toast.addEventListener('mouseleave', mouseLeaveHandler );
  if ( cfg.closeButton ) cfg.closeButton.addEventListener('click', hide);
  document.startViewTransition(() => {
    cfg.showing = true;
    cfg.onShow && cfg.onShow(toast);
    getToastWrapper().appendChild(toast);
    if ( window?.ah?.isDesktop) animate(toast, 'slide-in-left');
    if ( cfg.duration > 0 ) cfg.timer = removeAfterInterval(toast);
  });
  
  return cfg;
}

function hide(arg){
  const toast = arg instanceof Event ? arg.target.closest('.Toast') : arg;
  const cfg = toast._toast;
  toast.removeEventListener('mouseenter', mouseEnterHandler);
  toast.removeEventListener('mouseleave', mouseLeaveHandler);
  if ( cfg.closeButton ) cfg.closeButton.removeEventListener('click', hide);
  document.startViewTransition(() => {
    clearTimeout(cfg.timer)
    cfg.showing = false;
    cfg.onHide && cfg.onHide(toast)
    getToastWrapper().removeChild(toast)
  });
  return cfg;
}

function removeAfterInterval(toast){
  const cfg = toast._toast;
  return setTimeout(() => {
    hide(toast);
  }, cfg.duration );
}

const mouseEnterHandler = e => clearTimeout(e.target?._toast?.timer);
const mouseLeaveHandler = e => {
  const toast = e.target, 
        cfg = toast._toast;
  if ( cfg.duration > 0 ) cfg.timer = removeAfterInterval(toast);
}

function getToastWrapper(){
  if ( !toastWrapper ) {
    toastWrapper = document.querySelector('.Toasts');
    // toastWrapper = document.body;
    if ( !toastWrapper ) {
      toastWrapper = document.createElement('div');
      toastWrapper.classList.add('Toasts');
      document.body.appendChild(toastWrapper);
    }
  }
  return toastWrapper;
}

function hideAll(){
  Array.from(getToastWrapper().children).forEach(n => n._toast.hide() );
}

export default { create, hideAll };
