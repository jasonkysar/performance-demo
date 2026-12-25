import { getElementsFromThing, supportsTooltipPositioning } from './_utils.js?v=version';
import { uniqueId } from './_utilities/unique-id.js?v=version';

// Wait for the shared fallback so tooltip methods remain synchronous.
const positioning = supportsTooltipPositioning()
  ? null
  : await import('./_utilities/popover-positioning.js?v=version');

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

function clearOpenState(tt) {
  clearTimeout(tt.hideTimer);
  tt.openController?.abort();
  tt.stopPositioning?.();
  tt.el.classList.remove('is-showing', 'is-shown');
}

function setOpenState(tt) {
  // Both show() and native toggle events can reach here for the same opening.
  if (!tt.message.matches(':popover-open') || tt.controller.signal.aborted) return;
  if (tt.openController && !tt.openController.signal.aborted) return;
  clearOpenState(tt);
  tt.el.classList.add('is-showing');
  tt.openController = new AbortController();
  const { signal } = tt.openController;
  if (positioning) {
    tt.stopPositioning = positioning.startPositioning(tt.trigger, tt.message, () => {
      positioning.positionTooltip(tt);
    });
    positioning.positionTooltip(tt);
  }
  // Manual popovers (including browsers without hint support) need an Escape handler.
  if (tt.message.popover === 'manual') {
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      tt.hide();
      e.preventDefault();
      e.stopPropagation();
    }, { signal });
  }
}

/**
 * Initialize authored tooltips without opening them. Repeated calls skip initialized wrappers.
 * @param {Element|string|Element[]|NodeList} [el='.Tooltip'] Wrappers or a selector.
 * @returns {void}
 */
function init(el = '.Tooltip') {
  getElementsFromThing(el).forEach(tooltip => {
    if (tooltip._tooltip) return;
    const message = tooltip.querySelector(':scope > .tt-message');
    if (!message) return;
    const trigger = tooltip.querySelector(':scope > .tt-trigger') || tooltip;
    const isManual = tooltip.dataset.trigger === 'manual';
    const isFocus = tooltip.dataset.trigger === 'focus';
    // Focus tooltips follow focus, without light-dismiss closing them on input clicks.
    message.setAttribute('popover', isManual || isFocus ? 'manual' : 'hint');
    message.id = message.id || uniqueId('keystone-tooltip');
    if (!message.hasAttribute('role')) message.setAttribute('role', 'tooltip');

    // Describe the actual controls, including inputs inside a .tt-trigger wrapper.
    const controls = trigger.matches(FOCUSABLE) ? [trigger] : [...trigger.querySelectorAll(FOCUSABLE)];
    controls.forEach(control => control.setAttribute('aria-describedby', message.id));
    // Trigger and popover listeners live until destroy; open-state listeners live until hide.
    const controller = new AbortController();
    const { signal } = controller;
    const tt = tooltip._tooltip = {
      el: tooltip, message, trigger, controls,
      show, hide, toggle, controller
    };
    if (positioning) message.classList.add('no-anchor');
    message.addEventListener('beforetoggle', e => {
      if (e.newState === 'closed') clearOpenState(tt);
    }, { signal });
    message.addEventListener('toggle', () => {
      if (message.matches(':popover-open')) setOpenState(tt);
      else clearOpenState(tt);
    }, { signal });
    if (!isManual) {
      tooltip.addEventListener('focusin', show, { signal });
      tooltip.addEventListener('focusout', hide, { signal });
      if (!isFocus) {
        tooltip.addEventListener('mouseenter', show, { signal });
        tooltip.addEventListener('mouseleave', hide, { signal });
      }
    }
    tooltip.addEventListener('click', hide, { signal });
    if (message.querySelector('.close')) tooltip.classList.add('has-close');
    tooltip.classList.add('tt-init');
  });
}

/**
 * Open the message using its trigger as the anchor.
 * @this {Object} Initialized instance from tooltipElement._tooltip.
 * @param {Event} [e] Focus or pointer event when used as an event handler.
 * @returns {void}
 */
function show(e) {
  const tt = e instanceof Event ? e.currentTarget._tooltip : this;
  clearTimeout(tt.hideTimer);
  if (!tt.message.isConnected || tt.message.matches(':popover-open')) return;
  tt.message.showPopover({ source: tt.trigger });
  if (tt.message.matches(':popover-open')) setOpenState(tt);
}

/**
 * Close the message and release open-state listeners and positioning observers.
 * @this {Object} Initialized instance from tooltipElement._tooltip.
 * @param {Event} [e] Leave, blur, or close-control event; omit to close immediately.
 * @returns {void}
 */
function hide(e) {
  const tt = e instanceof Event ? e.currentTarget._tooltip : this;
  if (e instanceof Event) {
    if (e.type === 'click') {
      if (!e.target.closest('.tt-message .close')) return;
      e.preventDefault();
      e.stopPropagation();
    } else {
      if (e.relatedTarget && tt.el.contains(e.relatedTarget)) return;
      // Allow the pointer to cross the gap, and keep focused tooltips open.
      clearTimeout(tt.hideTimer);
      tt.hideTimer = setTimeout(() => {
        if (tt.el.contains(document.activeElement)) return;
        if (tt.el.dataset.trigger !== 'focus' && tt.el.matches(':hover')) return;
        tt.hide();
      }, 100);
      return;
    }
  }
  clearTimeout(tt.hideTimer);
  if (tt.message.matches(':popover-open')) tt.message.hidePopover();
  else clearOpenState(tt);
}

/**
 * Open or close the message immediately.
 * @this {Object} Initialized instance from tooltipElement._tooltip.
 * @returns {void}
 */
function toggle() {
  this[this.message.matches(':popover-open') ? 'hide' : 'show']();
}

/**
 * Wrap an existing element in a tooltip button and initialize it.
 * @param {Element|string} triggerEl Element to wrap or its selector.
 * @param {string} message Message HTML.
 * @param {string} [addClass] Space-separated classes to add to the generated trigger button.
 * @returns {HTMLSpanElement|undefined} New wrapper, or undefined if already initialized.
 */
function create(triggerEl, message, addClass) {
  triggerEl = typeof triggerEl === 'string' ? document.querySelector(triggerEl) : triggerEl;
  const tooltip = triggerEl.classList.contains('Tooltip') ? triggerEl : triggerEl.closest('.Tooltip');
  if (tooltip && tooltip._tooltip) return;
  const tooltipWrapper = document.createElement('span');
  const triggerWrapper = document.createElement('button');
  triggerWrapper.type = 'button';
  tooltipWrapper.appendChild(triggerWrapper);
  tooltipWrapper.className = 'Tooltip';
  triggerWrapper.className = `tt-trigger${addClass ? ' ' + addClass : ''}`;
  triggerEl.replaceWith(tooltipWrapper);
  triggerWrapper.appendChild(triggerEl);
  tooltipWrapper.insertAdjacentHTML('beforeend', `<span role="tooltip" class="tt-message" popover="hint">${message}</span>`);
  init(tooltipWrapper);
  return tooltipWrapper;
}

/**
 * Close and remove a tooltip, preserving the original contents of its trigger.
 * @param {Element} el Tooltip wrapper or one of its descendants.
 * @returns {void}
 */
function destroy(el) {
  const tooltip = el.classList.contains('Tooltip') ? el : el.closest('.Tooltip');
  if (tooltip && tooltip._tooltip) {
    const tt = tooltip._tooltip;
    tt.hide();
    clearOpenState(tt);
    tt.controller.abort();
    tt.controls.forEach(control => control.removeAttribute('aria-describedby'));
    if (tt.trigger !== tooltip) {
      tooltip.replaceWith(...tt.trigger.childNodes);
    } else {
      tt.message.remove();
      tooltip.classList.remove('Tooltip', 'tt-init', 'has-close');
    }
    delete tooltip._tooltip;
  }
}

export default { init, show, hide, toggle, create, destroy };
