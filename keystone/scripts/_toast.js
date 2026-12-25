import { setAttributes, getElementFromThing, timeToMs, isPlainObject } from "./_utils.js?v=version";
import { animate } from "./_animations.js?v=version";
import { uniqueId } from './_utilities/unique-id.js?v=version';

const DEFAULT_OPTIONS = { closeButton: true, duration: 3000, importance: 'normal' };
const CLOSE_CLASS = 'btn-close';
const CONTENT_CLASS = 'tContent';

let toastWrapper;
let openController;

/**
 * Create a toast. Set closeButton to false to omit the corner close button.
 * @param {Object|string|Element} options Toast options or content.
 * @param {number|string} [duration] Optional dismissal duration override.
 * @returns {Object|null} Toast configuration and instance methods.
 */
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
    'aria-live': opts.importance === 'high' ? 'assertive' : 'polite',
    'aria-atomic': 'true'
  });

  if ( opts.closeButton ) {
    toast.classList.add('has-close');
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.classList.add(CLOSE_CLASS);
    closeButton.setAttribute('data-toast-close', '');
    closeButton.setAttribute('aria-label', 'Close notification');
    toast.appendChild(closeButton);
  }

  const content = document.createElement('div');
  content.classList.add(CONTENT_CLASS);
  content.appendChild(opts.contentEl);
  toast.appendChild(content);

  toast._toast = opts;
  opts.el = toast;
  opts.hide = () => hide(toast);
  opts.destroy = opts.hide;
  opts.show = () => show(toast);
  return opts;
}

function show(toast){
  const cfg = toast._toast;
  cfg.controller?.abort();
  cfg.controller = new AbortController();
  const options = { signal: cfg.controller.signal };
  cfg.showing = true;
  toast.style.viewTransitionName = uniqueId('toast');
  toast.addEventListener('mouseenter', mouseEnterHandler, options);
  toast.addEventListener('mouseleave', mouseLeaveHandler, options);
  toast.addEventListener('click', closeClickHandler, options);
  document.startViewTransition(() => {
    if ( options.signal.aborted ) return;
    cfg.onShow && cfg.onShow(toast);
    getToastWrapper().appendChild(toast);
    if ( !openController ) {
      openController = new AbortController();
      const options = { capture: true, signal: openController.signal };
      document.addEventListener('focusin', syncToastWrapper, options);
      document.addEventListener('close', syncToastWrapper, options);
    }
    syncToastWrapper();
    if ( window?.ah?.isDesktop) animate(toast, 'slide-in-left');
    if ( cfg.duration > 0 ) cfg.timer = removeAfterInterval(toast);
  });
  
  return cfg;
}

function closeClickHandler(event){
  const closeButton = event.target.closest?.('[data-toast-close]');
  if ( !closeButton || closeButton.closest('.Toast') !== event.currentTarget ) return;
  event.preventDefault();
  // A toast's close control must not also close its containing dialog.
  event.stopPropagation();
  hide(event.currentTarget);
}

function hide(toast){
  const cfg = toast._toast;
  if ( !cfg.showing ) return cfg;
  cfg.showing = false;
  cfg.controller?.abort();
  clearTimeout(cfg.timer);
  document.startViewTransition(() => {
    if ( toast.isConnected ) cfg.onHide && cfg.onHide(toast);
    toast.remove();
    if ( toastWrapper && !toastWrapper.childElementCount ) {
      openController?.abort();
      openController = null;
      toastWrapper.hidePopover();
      document.body.appendChild(toastWrapper);
    }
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
    if ( !toastWrapper ) {
      toastWrapper = document.createElement('div');
      toastWrapper.classList.add('Toasts');
      document.body.appendChild(toastWrapper);
    }
    toastWrapper.popover = 'manual';
  }
  return toastWrapper;
}

function syncToastWrapper(){
  if ( !toastWrapper?.childElementCount ) return;
  // Modal descendants stay interactive; top-layer positioning escapes clipping.
  const modal = document.activeElement?.closest('dialog:modal') ||
    Array.from(document.querySelectorAll('dialog:modal')).at(-1);
  const host = modal || document.body;
  if ( toastWrapper.parentElement !== host ) host.appendChild(toastWrapper);
  if ( !toastWrapper.matches(':popover-open') ) toastWrapper.showPopover();
}

function hideAll(){
  if ( toastWrapper ) Array.from(toastWrapper.children).forEach(n => n._toast.hide() );
}

export default { create, hideAll };
