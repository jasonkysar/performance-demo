import { getElementsFromThing, setAttributes } from "./_utils.js?v=version";
import { uniqueId } from './_utilities/unique-id.js?v=version';

// TODO: simple animation, events?, min-width of options, max-height of options, support for label, error, help text, 

/**
 * Initializes `.Custom-Select` widgets and stores their runtime config on the element.
 * Repeated initialization keeps the existing instance.
 *
 * @param {import("./_utils.js").Thing} selector Element, collection, or selector string to initialize.
 * @returns {void}
 */
function init(selector) {
  let elements = getElementsFromThing(selector);
  elements.forEach( el => {
    if (el._select) return;
    let cs = {
      el: el,
      id: el.id || uniqueId('custom-select'),
      input: el.querySelector(':scope > input'),
      selector: el.querySelector(':scope > .selector'),
      optionsEl: el.querySelector(':scope > .options'),
      selectedIndex: 1,
      options: null,
      selected: el.querySelector(':scope > .options > [aria-selected="true"]'),
      value: el.value || el.getAttribute('value') || el.dataset.value,
      opened: false,
      controller: new AbortController(),
      select: (option, suppressEvents) => {
        if (el._select === cs) selectOption(el, option, suppressEvents);
      },
      destroy: () => destroySelect(cs)
    };
    cs.options = cs.optionsEl.children;
    // Restore only enhancement attributes; the current selection/value is content state.
    cs.attributes = [
      [el, ['id']],
      [cs.selector, ['id', 'aria-haspopup', 'aria-expanded', 'aria-controls']],
      [cs.optionsEl, ['id', 'aria-labelledby']],
      ...Array.from(cs.options, option => [option, ['tabindex', 'role', 'aria-disabled']])
    ].map(([element, names]) => [element, Object.fromEntries(
      names.map(name => [name, element.getAttribute(name)])
    )]);
    cs.atBottom = el.classList.contains('at-bottom');
    cs.optionsOffset = el.style.getPropertyValue('--options-offset');
    cs.optionsOffsetPriority = el.style.getPropertyPriority('--options-offset');
    cs.update = cs.select;
    el._select = cs;
    el.id = cs.id;
    
    cs.selector.id = cs.selector.id || uniqueId(`${cs.id}-selector`);
    cs.optionsEl.id = cs.optionsEl.id || uniqueId(`${cs.id}-options`);
    cs.selector.setAttribute('aria-haspopup', 'listbox');
    cs.selector.setAttribute('aria-expanded', 'false');
    cs.optionsEl.setAttribute('aria-labelledby', cs.selector.id);
    cs.selector.setAttribute('aria-controls', cs.optionsEl.id);
    cs.selected = Array.from(cs.options).find(option => option.getAttribute('aria-selected') === 'true') ||
      Array.from(cs.options).find(option => option.classList.contains('selected'));
    for ( let i =0; i < cs.options.length; i++) {
      const opt = cs.options[i];
      opt.setAttribute('tabindex', '-1');
      if (opt === cs.selected) {
        cs.selectedIndex = i
        opt.setAttribute('aria-selected', 'true')
      } else {
        opt.setAttribute('aria-selected', 'false')
      }
      opt.setAttribute('role', 'option');
      if ( opt.classList.contains('disabled') || opt.getAttribute('disabled') ) {
        opt.setAttribute('aria-disabled', 'true');
      }
    }
    const options = { signal: cs.controller.signal };
    el.addEventListener('keydown', interactionHandler, options);
    el.addEventListener('mouseup', interactionHandler, options);
    el.addEventListener('focusout', blurHandler, options);
  });
}

/**
 * Returns the next enabled option sibling in the requested direction.
 *
 * Disabled options are skipped recursively until an enabled sibling is found.
 *
 * @param {Element} el Starting option element.
 * @param {"next"|"previous"} [direction="next"] Traversal direction.
 * @param {Element} [original] Original element used during recursive traversal.
 * @returns {Element|null} The next enabled sibling option, or `null`.
 */
function getSibling(el, direction = 'next', original){
  const sib = el[direction === 'next' ? 'nextElementSibling' : 'previousElementSibling'];
  if ( !sib ) {
    return null;
  } else {
    const isDisabled = sib.disabled || sib.classList.contains('disabled') || sib.getAttribute('disabled') != null;
    return isDisabled ? getSibling(sib, direction, original || el) : sib;
  }
}

/**
 * Opens or closes a select menu.
 *
 * Accepts either the select element itself or an event whose target is inside it.
 *
 * @param {Element|Event} select select element or related event.
 * @param {"open"|"close"} [toState] Explicit target state. Defaults to toggling.
 * @returns {void}
 */
function toggle(select, toState) {
  select = select instanceof Element ? select : select.target;
  const cs = select._select;
  toState = toState || (cs.opened ? "close" : "open");
  if ( !cs.opened && toState == "open") {
    const rects = select.getBoundingClientRect();
    const nearBottom = (window.innerHeight - rects.y - rects.height / 2) / window.innerHeight <= 0.5;
    select.classList[nearBottom ? "add" : "remove"]("at-bottom");
    select.style.setProperty("--options-offset", ( cs.selectedIndex / cs.options.length ) * -100 + "%");
    cs.selector.setAttribute('aria-expanded', 'true')
    cs.opened = true;
    cs.frame = requestAnimationFrame(() => {
      delete cs.frame;
      if (!cs.controller.signal.aborted && cs.opened && select.isConnected) cs.selected?.focus();
    });
  } else if ( cs.opened && toState == "close" ) {
    cancelAnimationFrame(cs.frame);
    delete cs.frame;
    cs.selector.setAttribute('aria-expanded', 'false');
    cs.opened = false;
  }
}

/**
 * Updates the selected option and syncs the hidden input plus DOM state.
 *
 * `option` may be an option element or a raw option value. When events are not
 * suppressed, both `change` and `input` are dispatched from the backing input.
 *
 * @param {Element} select Root `.Custom-Select` element.
 * @param {Element|string|null|undefined} option Option element or option value.
 * @param {boolean} [suppressEvents=false] Whether to skip input/change events.
 * @returns {void}
 */
function selectOption(select, option, suppressEvents = false) {
  const cs = select._select;
  let newValue = cs.input.value, optIndex = 0;
  if ( option instanceof Element ) {
    newValue = option.dataset.value || option.value;
  } else {
    newValue = option ? option : cs.input.value;
    option = Array.from(cs.options).find(opt => opt.dataset.value == newValue || opt.value == newValue );
  } 
  
  if ( !option || option.disabled || option.classList.contains('disabled') || newValue == cs.value ) return;
  
  for (optIndex; optIndex < cs.options.length; optIndex++ ) {
    const opt = cs.options[optIndex];
    if ( opt.dataset.value == newValue || opt.value == newValue ) {
      option = opt;
      break;
    }
  } 
  cs.input.value = cs.value = select.value = select.dataset["value"] = newValue;
  
  cs.selected?.removeAttribute('aria-selected');
  cs.selected = option;
  cs.selector.innerHTML = option.innerHTML;
  cs.selected.setAttribute('aria-selected', 'true');
  cs.selectedIndex = optIndex
  
  if ( !suppressEvents ) {
    cs.input.dispatchEvent(new Event("change", { bubbles: true }));
    cs.input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (select._select === cs) toggle(select, 'close');
}

/**
 * Handles keyboard and mouse interactions for the active select.
 *
 * @param {KeyboardEvent|MouseEvent} e Interaction event.
 * @returns {void}
 */
function interactionHandler(e) {
  const select = e.currentTarget;
  const cs = select._select;
  if (select.hasAttribute('disabled')) return;
  const closest = e.target.closest(`.selector, .options > [role="option"]`);
  if (!closest || closest.closest('.Custom-Select') !== select) return;
  const isOption = closest.getAttribute('role') == 'option';
  switch (e.key || e.type) {
    case "mouseup":
    case "Enter":
    case " ":
      if ( closest == cs.selector ) toggle(select);
      if ( isOption ) selectOption(select, closest);
      if (e.type === 'keydown' && !cs.controller.signal.aborted) cs.selector.focus();
      e.preventDefault();
      break;
    case "ArrowDown": 
    case "ArrowUp":
      if ( closest == cs.selector ) toggle(select, "open");
      else if ( isOption ) getSibling(closest, e.key === 'ArrowDown' ? 'next' : 'previous')?.focus();
      e.preventDefault();
      break;
    case "Escape": 
    case  "Tab":
      if (!cs.opened) return;
      toggle(select, "close");
      // TODO: Go to option 1 like a select does on tab when open
      if ( e.key === 'Tab') return;
      cs.selector.focus();
      e.preventDefault();
      break;
  }
}

/**
 * Closes the menu when focus leaves the widget.
 *
 * @param {FocusEvent} e Focus transition event.
 * @returns {void}
 */
function blurHandler(e) {
  let select = e.currentTarget;
  if (e.relatedTarget && select.contains(e.relatedTarget)) {
    e.stopPropagation();
    return;
  }
  toggle(select, "close");
}

/**
 * Releases a select's listeners and pending focus work, restoring enhancement attributes.
 * The authored elements and current selected value remain available for reinitialization.
 * Calling a retained instance's destroy method again has no effect.
 * @param {Object} cs Custom-select instance.
 * @returns {void}
 */
function destroySelect(cs) {
  if (cs.controller.signal.aborted) return;
  cs.controller.abort();
  cancelAnimationFrame(cs.frame);
  delete cs.frame;
  cs.opened = false;
  for (const [element, attributes] of cs.attributes) setAttributes(element, attributes);
  cs.el.classList.toggle('at-bottom', cs.atBottom);
  if (cs.optionsOffset) {
    cs.el.style.setProperty('--options-offset', cs.optionsOffset, cs.optionsOffsetPriority);
  } else {
    cs.el.style.removeProperty('--options-offset');
  }
  delete cs.el._select;
}

/**
 * Tears down initialized widgets without removing their markup or current values.
 * Call before removing a widget from the DOM. Safe to call repeatedly.
 * @param {import("./_utils.js").Thing} selector Element, collection, or selector string.
 * @returns {void}
 */
function destroy(selector) {
  getElementsFromThing(selector)?.forEach(element => element._select?.destroy());
}

export default { init, destroy };
