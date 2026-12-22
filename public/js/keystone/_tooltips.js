import { getElementsFromThing, overflowParent } from "./_utils.js?v=1776033508941";

function getOffset(child){
  const cr = child.getBoundingClientRect();
  const ar = overflowParent(child).getBoundingClientRect();
  let out = { classes: [], x: '50%'};
  if ( ar.width < MAX_WIDTH ) {
    out.classes.push('full');
    out.x = cr.left - ar.left + MIN_EDGE;
    out.width = ar.width - 2 * MIN_EDGE
  }
  else if ( cr.left - ar.left < MIN_EDGE ) out.classes.push('left');
  if ( cr.top - ar.top < MIN_EDGE ) out.classes.push('bottom');
  out.width = Math.min(MAX_WIDTH, ar.width);

  return out;
  return {
    y: `calc(50% - ${(childRect.top - ancestorRect.top) + MIN_EDGE})`,
    x: `calc(50% - ${(childRect.right - ancestorRect.right) + MIN_EDGE})`
  }
}


const MIN_EDGE = 16;
const MAX_WIDTH = 364;
const POSITION_CLASSES = ['top', 'bottom', 'left', 'right', 'full'];
const CLOSE_SELECTOR = '.close';

const removePositionClasses = el => el.classList.remove(...POSITION_CLASSES);

const getPositionClasses = (el, tt) => {
  let classes = [], rect, originalStyle = el.style, 
      forceBottom = tt.forcedPosition.includes('bottom');
  el.style.visibility = "hidden";
  el.style.display = 'inline-block';
  rect = el.getBoundingClientRect();
  
  if ( window.innerWidth < MAX_WIDTH ) {
    classes.push('full'); 
    if ( forceBottom ) classes.push('bottom');
  } else {
    if (rect.left < MIN_EDGE) classes.push("right");
    else if ( window.innerWidth - rect.right < MIN_EDGE) classes.push("left");

    if (forceBottom || rect.top < MIN_EDGE) classes.push("bottom");
    else classes.push('top');
  }
  el.style = originalStyle;
  return classes;
}

function init(el = ".tooltip") {
  let tooltips = getElementsFromThing(el)

  tooltips.forEach( tooltip => {
    if ( !tooltip._tooltip ) {
      const closeButton = tooltip.querySelector(`:scope ${CLOSE_SELECTOR}`);
      const isManual = tooltip.dataset.trigger === 'manual';
      const isFocus = tooltip.dataset.trigger === 'focus';
      if ( closeButton )  tooltip.classList.add('has-close');
      tooltip._tooltip = {
        el: tooltip,
        show: show,
        hide: hide,
        toggle: toggle,
        forcedPosition: tooltip.dataset.position || '',
        originalClasses: tooltip.className
      };
      if ( !isManual ) {
        tooltip.addEventListener("focusin", show);
        tooltip.addEventListener("focusout", hide);
        if ( !isFocus ) {
          tooltip.addEventListener("mouseenter", show);
          tooltip.addEventListener("mouseleave", hide);
        }
      }
      tooltip.addEventListener("keydown", hide);
      if ( closeButton ) {
        tooltip.addEventListener("click", hide);
      }
      tooltip.classList.add('tt-init');
    }
  });
}

function show(e) {
  const tooltip = e instanceof Event ? e.currentTarget : this.el;
  const message = tooltip.querySelector(":scope > .tt-message");
  if (!message) return;
  // TODO: Pluck this display from a custom property maybe
  removePositionClasses(tooltip);
  tooltip.classList.add(...getPositionClasses(message, tooltip._tooltip));
  tooltip.classList.add('is-showing');  
};
  
function hide(e) {
  let tooltip;
  if ( !(e instanceof Event) ) {
    tooltip = this.el;
    tooltip.classList.remove('is-showing', 'is-shown');
    return;
  }
  tooltip = e.currentTarget;
  const isClose = !!e.target.closest(CLOSE_SELECTOR) || e.target.matches(CLOSE_SELECTOR);

  if ( e.type === 'keydown' && e.key != 'Escape' ) return;
  else if ( e.type === 'focusout' && (!!e.relatedTarget && tooltip.contains(e.relatedTarget)) ) return;
  else if ( e.type === 'click' && !isClose ) return;
  tooltip.classList.remove('is-showing', 'is-shown');
  
  e.stopPropagation();
  e.preventDefault();
}

function toggle(){
  this[this.el.classList.contains('is-showing') ? 'hide' : 'show']();
}

function create(triggerEl, message, addClass) {
  triggerEl = typeof triggerEl === 'string' ? document.querySelector(triggerEl) : triggerEl;
  const tooltip = triggerEl.classList.contains('tooltip') ? triggerEl : triggerEl.closest('.tooltip');
  if ( tooltip && tooltip._tooltip ) return;
  const tooltipWrapper = document.createElement('span');
  const triggerWrapper = document.createElement('button');
  tooltipWrapper.appendChild(triggerWrapper);
  tooltipWrapper.classList.add('tooltip');
  triggerWrapper.classList.add('tt-trigger');
  triggerWrapper.className += addClass ? ` ${addClass}` : '';
  triggerEl.replaceWith(tooltipWrapper);
  triggerWrapper.appendChild(triggerEl);
  tooltipWrapper.insertAdjacentHTML('beforeend', `<span role="tooltip" class="tt-message">${message}</span>`);
  init(tooltipWrapper);
  return tooltipWrapper;
}

function destroy(el) {
  const tooltip = el.classList.contains('tooltip') ? el : el.closest('.tooltip');
  if ( tooltip && tooltip._tooltip ) {
    const message = tooltip.querySelector('.tt-message');
    const trigger = tooltip.querySelector('.tt-trigger');
    tooltip.removeEventListener("focusin", show);
    tooltip.removeEventListener("focusout", hide);
    tooltip.removeEventListener("mouseenter", show);
    tooltip.removeEventListener("mouseleave", hide);
    tooltip.removeEventListener("keydown", hide);
    tooltip.removeEventListener("click", hide);
    if ( trigger) {
      tooltip.replaceWith(...trigger.childNodes);
    } else {
      if ( message ) message.remove();
      tooltip.classList.remove('tooltip', 'tt-init', 'top', 'bottom');
    }
    delete tooltip._tooltip;
  }
}

export default { init, show, hide, toggle, create, destroy };
