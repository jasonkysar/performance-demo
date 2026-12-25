import { datasetToObject, getElementFromThing, getElementsFromThing, supportsAnchorPositioning } from './_utils.js?v=version';
import { uniqueId } from './_utilities/unique-id.js?v=version';

/**
 * @typedef {Object} DropdownOptions
 * @property {Element|string} target Existing dropdown element or its selector.
 * @property {HTMLButtonElement|string} [trigger] Button to connect using popovertarget.
 * @property {'bottom-start'|'bottom-center'|'bottom-end'|'top-start'|'top-center'|'top-end'} [position='bottom-start'] Preferred placement; flips when space is limited unless flip is false.
 * @property {boolean} [flip=true] Allow placement to flip when space is limited. False keeps the requested position.
 * @property {string} [addClass=''] Space-separated custom classes to append to the dropdown.
 */

const DEFAULTS = {
  position: 'bottom-start',
  flip: true,
  addClass: ''
};

const SELECTOR = '.Dropdown[popover]';
const EVENT_PREFIX = 'dropdown';
// Wait for the fallback before exposing the synchronous dropdown API.
const positioning = supportsAnchorPositioning()
  ? null
  : await import('./_utilities/popover-positioning.js?v=version');
const instances = new WeakMap();
let listening = false;

function findTrigger(element) {
  return [...document.querySelectorAll('button[popovertarget]')].find(button => {
    return button.popoverTargetElement === element && button.popoverTargetAction !== 'hide';
  });
}

/** A nonmodal dropdown backed by a native auto popover. Use create() to reuse instances. */
export class Dropdown {
  /**
   * Enhance an existing element. Content stays in place and can be edited directly in the DOM.
   * @param {DropdownOptions} options Initial configuration; JavaScript options override data attributes.
   * @throws {Error} If the target or an explicitly supplied trigger cannot be found.
   */
  constructor(options) {
    this.el = getElementFromThing(options.target);
    if (!(this.el instanceof HTMLElement)) {
      throw new Error(`Dropdown target not found: ${options.target}`);
    }

    this.options = Object.assign({}, DEFAULTS, datasetToObject(this.el.dataset), options);
    this.trigger = getElementFromThing(this.options.trigger);
    if (this.options.trigger && !(this.trigger instanceof HTMLButtonElement)) {
      throw new Error('Dropdown trigger must be a button.');
    }

    this.listeners = new AbortController();
    this.destroyed = false;
    this.el.id = this.el.id || uniqueId('dropdown');

    this.el.classList.add('Dropdown', ...this.options.addClass.split(/\s+/).filter(Boolean));
    this.el.popover = 'auto';
    this.el.dataset.position = this.options.position;
    this.el.dataset.flip = this.options.flip;

    if (this.trigger) {
      this.trigger.popoverTargetElement = this.el;
      this.trigger.popoverTargetAction = 'toggle';
    }

    if (positioning) {
      this.el.classList.add('no-anchor');
      this.el.addEventListener('beforetoggle', event => {
        if (event.newState === 'open') {
          this.opener = event.source || this.opener || this.trigger || findTrigger(this.el);
          this.stopPositioning?.();
          this.stopPositioning = positioning.startPositioning(this.opener, this.el, () => {
            positioning.positionDropdown(this);
          });
        } else {
          this.stopPositioning?.();
        }
      }, { signal: this.listeners.signal });
    }

    this.el.addEventListener('toggle', event => {
      this.el.dispatchEvent(new CustomEvent(`${EVENT_PREFIX}:${event.newState === 'open' ? 'show' : 'hide'}`, {
        bubbles: true,
        detail: { dropdown: this }
      }));
    }, { signal: this.listeners.signal });

    instances.set(this.el, this);
  }

  /**
   * Open without blocking background interaction. The source button anchors the dropdown.
   * @param {HTMLButtonElement|string} [trigger=this.trigger] Invoking button or selector; omit to reuse the configured or native trigger.
   * @returns {Dropdown} This instance.
   * @throws {Error} If the instance was destroyed or no connected source button is available.
   */
  show(trigger = this.trigger) {
    if (this.destroyed) throw new Error('This dropdown has been destroyed.');
    if (this.el.matches(':popover-open')) return this;

    const source = getElementFromThing(trigger) || findTrigger(this.el);

    if (!(source instanceof HTMLButtonElement) || !source.isConnected) {
      throw new Error('A dropdown needs a connected source button.');
    }

    this.opener = source;
    this.el.showPopover({ source });
    if (positioning && this.el.matches(':popover-open')) positioning.positionDropdown(this);
    return this;
  }

  /**
   * Close using native popover focus behavior. Repeated calls have no effect.
   * @returns {Dropdown} This instance.
   */
  hide() {
    if (this.el.matches(':popover-open')) this.el.hidePopover();
    return this;
  }

  /**
   * Toggle visibility using the configured or supplied source button.
   * @param {HTMLButtonElement|string} [trigger=this.trigger] Invoking button or selector.
   * @returns {Dropdown} This instance.
   */
  toggle(trigger = this.trigger) {
    return this.el.matches(':popover-open') ? this.hide() : this.show(trigger);
  }

  /**
   * Close, remove listeners and connected trigger targets, and remove the dropdown and its content.
   * @returns {Dropdown} This destroyed instance. Repeated calls have no effect.
   */
  destroy() {
    if (this.destroyed) return this;

    this.hide();
    this.stopPositioning?.();
    this.listeners.abort();
    for (const button of document.querySelectorAll('button')) {
      if (button.popoverTargetElement === this.el) button.popoverTargetElement = null;
    }
    instances.delete(this.el);
    this.el.remove();
    this.destroyed = true;
    return this;
  }
}

/**
 * Find an existing instance from its dropdown element or selector.
 * @param {Element|string} target Dropdown element or selector.
 * @returns {Dropdown|null} The instance, or null when it has not been initialized.
 */
export function get(target) {
  return instances.get(getElementFromThing(target)) || null;
}

/**
 * Enhance a dropdown without opening it, or return its existing instance.
 * Options configure a new instance only. Edit content directly through the DOM.
 * @param {DropdownOptions} options Initial configuration.
 * @returns {Dropdown} The new or existing instance.
 */
export function create(options) {
  return get(options.target) || new Dropdown(options);
}

/**
 * Initialize authored dropdowns without opening them. Native popovertarget buttons need no click handlers.
 * @param {Element|string|Iterable<Element>} [targets='.Dropdown[popover]'] Elements or a selector.
 * @returns {Dropdown[]} Initialized instances.
 */
export function init(targets = SELECTOR) {
  return Array.from(getElementsFromThing(targets) || [], target => create({ target }));
}

/**
 * Initialize native dropdown targets on first click, including dynamically inserted markup.
 * Call once after document.body exists. Native button behavior still handles the toggle.
 * @returns {void}
 */
export function addGlobalClickListener() {
  if (listening) return;
  listening = true;

  document.body.addEventListener('click', event => {
    if (event.defaultPrevented) return;
    const button = event.target.closest('button[popovertarget]');
    if (!button || button.disabled) return;
    const target = button.popoverTargetElement;
    if (target?.matches(SELECTOR)) {
      const dropdown = create({ target });
      if (button.popoverTargetAction !== 'hide') dropdown.opener = button;
    }
  });
}

export default { Dropdown, create, get, init, addGlobalClickListener };
