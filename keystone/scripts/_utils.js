import load from './_utilities/load.js?v=version';
export { default as debounce } from './_utilities/debounce.js?v=version';
export { default as throttle } from './_utilities/throttle.js?v=version';

/**
 * Check for the CSS anchor positioning features used by Keystone dropdowns.
 * @returns {boolean} Whether native placement, flipping, and anchor sizing are supported.
 */
export function supportsAnchorPositioning() {
  return CSS.supports('position-anchor', 'auto')
    && CSS.supports('position-area', 'block-end span-inline-end')
    && CSS.supports('position-area', 'block-end span-all')
    && CSS.supports('justify-self', 'anchor-center')
    && CSS.supports('position-try-fallbacks', 'flip-block, flip-inline, flip-block flip-inline')
    && CSS.supports('max-height', 'anchor-size(height)');
}

/**
 * Check for native tooltip placement, including scoped names and centered alignment.
 * Arrow rendering is optional and is checked separately in CSS.
 * @returns {boolean} Whether the CSS features required to position tooltip messages are supported.
 */
export function supportsTooltipPositioning() {
  return CSS.supports('anchor-name', '--tt-anchor')
    && CSS.supports('anchor-scope', '--tt-anchor')
    && CSS.supports('position-anchor', '--tt-anchor')
    && CSS.supports('position-area', 'top span-all')
    && CSS.supports('justify-self', 'anchor-center')
    && CSS.supports('position-try-fallbacks', 'flip-block');
}

/**
 * Set attribute values as strings, removing attributes with null or undefined values.
 * Use toggleAttribute separately for native boolean attributes such as disabled and hidden.
 * @param {Element} element Element to update.
 * @param {Object.<string, string|number|boolean|null|undefined>} attributes Attribute values.
 * @returns {void}
 */
export function setAttributes(element, attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value == null) {
      element.removeAttribute(name);
    } else {
      element.setAttribute(name, String(value));
    }
  }
}

/**
 * Resolves an arbitrary "thing" (Element, jQuery object, or selector string) to a real DOM Element.
 * @param {Thing} thing - Element, jQuery object, or selector string to resolve.
 * @param {allowCreate} boolean - if true, will check if html string and create a node.
 * @returns {Element|null} The resolved Element, or {@code null} if not found or input is falsy.
 */
export const getElementFromThing = (thing, allowCreate, type = 'div') => {
  if ( !thing ) return null;
  if ( thing instanceof Element ) return thing;
  if ( !!window.jQuery && thing instanceof jQuery ) return thing[0];
  if ( typeof thing === 'string' ) {
    if ( allowCreate && ( isHtmlString(thing) || !LIKELY_SELECTOR.test(thing) ) ) {
      return document.createRange().createContextualFragment(thing).firstChild;
    } else {
      return document.querySelector(thing) || thing;
    }
  }
  return thing instanceof Element ? thing : null; 
}

export const getElementsFromThing = things => {
  if ( !things ) return null;
  if ( things instanceof Element ) return [things];
  if ( window.jQuery && things instanceof jQuery ) return Array.from(things);
  if ( typeof things === 'string' ) return document.querySelectorAll(things);
  return things; 
}

const LIKELY_SELECTOR = /^(?:\.|#)/i;
export const isSelector = arg => typeof arg === 'string' && LIKELY_SELECTOR.test(arg);
export const isHtmlString = arg => typeof arg === 'string' && ( arg = arg.trim(), arg[0] === "<" && arg.slice(-1) === ">" && arg.length >= 3 );
export const isPlainObject = o => {
  if (typeof o !== 'object' || o === null) return false;
  const p = Object.getPrototypeOf(o);
  return p === null || p === Object.prototype;
}

const RE_NUMBER = /^-?[\d\.]+$/i
export const datasetToObject = (dataset, start) => {
  dataset = dataset instanceof Element ? dataset.dataset : dataset;
  let obj = {};
  const len = start && start.length; /* dialog */
  for (const key in dataset) {
    const value = dataset[key];
    const newKey = !len ? key : key.slice(len, len + 1).toLowerCase() + key.slice(len + 1);
    if ( RE_NUMBER.test(value) ) obj[newKey] = +value;
    else obj[newKey] = value === 'true' ? true : ( value === 'false' ? false : value );
  }
  return obj;
}

export const animationFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

const NUMBER_RE = /^((?:-?\d+\.\d+)|(?:-?\.\d+)|(?:-?\d+))\s?(\D+)?/i;
export const timeToMs = (time = 0, fallback = 0) => {
  const parts = String(time).trim().match(NUMBER_RE);
  const num = Number(parts[1] || 0);
  const units = (parts[2] || '').trim().toLowerCase();
  if ( num <= 0 ) {
    return fallback;
  } else if ( units || num < 1 ) {
    const multiplier = (units === 'm' || units.indexOf('min') === 0 ) ? 60000 : 
                      ( (!units && num < 1 ) || units.indexOf('s') === 0 ? 1000 : 1 );
    return num * multiplier;
  }
  return num;
}

const FOCUSABLES = `:is(a[href],input,select,textarea,button,[tabindex]):not([disabled]):not([tabindex="-1"],.tt-trigger)`
export const focusInside = (el = document.body, opts = { preventScroll: true}) => {
  for (const focusable of el.querySelectorAll(`:scope ${FOCUSABLES}`)) {
    focusable.focus(opts);
    if (document.activeElement === focusable) return true;
  }
  return false;
}

export const overflowParent = el => {
  let parent = el.parentElement;
  while (parent) {
    const style = window.getComputedStyle(parent);
    if (style.overflow === 'hidden' || style.overflowX === 'hidden' || style.overflowY === 'hidden') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return document.body; 
}



function determineBounds(el, ancestor){
  const elRect = el.getBoundingClientRect();
  const ancestorRect = ancestor.getBoundingClientRect();
  const top = elRect.top - ancestorRect.top;
  const left = elRect.left - ancestorRect.left;
  const right = ancestorRect.right - elRect.right;
  const bottom = ancestorRect.bottom - elRect.bottom;
  const isInBounds = top >= 0 && left >= 0 && right >= 0 && bottom >= 0;

  return {
    maxWidth: elRect.width + left + right,
    isInBounds,
    top,
    left,
    right,
    bottom
  };
}


/**
 * Creates a debounced function that batches arguments and makes a final call after a delay.
 *
 * @param {Function} fn The function to throttle.
 * @param {number} wait Delay in milliseconds.
 * @returns {Function} Throttled function.
 */

export function accumulate(fn, wait = 150) {
  let batch = [];
  let lastThis, timeoutId;

  const nextBatch = function () {
    if ( batch.length ) {
      const lastBatch = batch;
      batch = [];
      fn.call(lastThis, lastBatch);
    }
  };

  function accumulator(...args) {
    lastThis = this;
    batch.push(args);
    clearTimeout(timeoutId);
    timeoutId = setTimeout(nextBatch, wait);
  }

  accumulator.flush = () => nextBatch();
  accumulator.cancel = function () {
    clearTimeout(timeoutId);
    batch = [];
    lastThis = null;
  };
  
  return accumulator;
}

// TODO: Test this on iOS Safari
/**
 * Locks or restores page scroll while preserving the current scroll position.
 * Adds inline styles on <body> to prevent scrolling and restores them when unlocked.
 * @param {boolean} lock - When {@code true}, lock scroll; when {@code false}, restore it.
 * @returns {void}
 */
export const lockScroll = lock => (document.scrollingElement || document.documentElement).classList.toggle('scroll-lock', !!lock);

export const getScrollbarWidth = el => {
  const s = window.getComputedStyle(el);
  return el.offsetWidth - el.clientWidth - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth);
}

export const replaceScripts = container => {
  container.querySelectorAll(':scope script').forEach( original => {
    if ( !original._executed ) {
      let script = document.createElement("script");
      original.attributes.forEach( attr => script.setAttribute(attr.name, attr.value));
      script.textContent = original.textContent;
      original.parentNode?.replaceChild(original, script);
      original._executed = true;
    }
  });
  return container;
}

export const parseHTML = (html, includeScripts) => {
  let fragment = typeof html == 'string' && document.createRange().createContextualFragment(html)
  if ( !fragment ) return new Nodes()
  // this won't work unless it is inserted into the dom
  return new Nodes( includeScripts ? [replaceScripts(fragment)] : [fragment] )
}

if (!Element.prototype.checkVisibility) {
  Element.prototype.checkVisibility = function(opts = {}) {
    const cs = getComputedStyle(this);
    return cs.display === 'none' || 
           ( opts.visibilityProperty && cs.visibility === 'hidden' ) || 
           ( opts.opacityProperty && parseFloat(cs.opacity) ) ? false : true;
  }
}
