import { animationFrame } from "./_utils.js";
import { getElementsFromThing } from "./_utils.js?v=1780257273388";

// TODO: simple animation, events?, min-width of options, max-height of options, support for label, error, help text, 
// TODO: destroy fn and handling re-initing existing custom selects
let csCounter = 1000;
let focusHandled = false;

/**
 * Initializes `.Custom-Select` widgets and stores their runtime config on the element.
 *
 * @param {import("./_utils.js").Thing} selector Element, collection, or selector string to initialize.
 * @returns {void}
 */
function init(selector) {
  let elements = getElementsFromThing(selector);
  if ( !focusHandled ) addGlobalFocusHandler()
  elements.forEach( el => {
    let cs = {
      el: el,
      id: el.id || `custom-select-${csCounter}`,
      input: el.querySelector(':scope > input'),
      selector: el.querySelector(':scope > .selector'),
      optionsEl: el.querySelector(':scope > .options'),
      selectedIndex: 1,
      options: null,
      selected: el.querySelector(':scope > .options > [aria-selected="true"]'),
      value: el.value || el.getAttribute('value') || el.dataset.value,
      opened: false,
      select: (option, events) => selectOption(el, option, events)
    };
    cs.options = cs.optionsEl.children;
    cs.update = cs.select;
    el._select = cs;
    
    cs.selector.id = cs.selector.id || `${cs.id}-selector`;
    cs.optionsEl.id = cs.optionsEl.id || `${cs.id}-options`;
    cs.selector.setAttribute('aria-haspopup', 'true');
    cs.selector.setAttribute('aria-expanded', 'false');
    cs.optionsEl.setAttribute('aria-labelledby', cs.selector.id);
    cs.el.setAttribute('aria-controls', cs.optionsEl.id);
    for ( let i =0; i < cs.options.length; i++) {
      const opt = cs.options[i];
      opt.setAttribute('tabindex', '-1');
      if ( opt.getAttribute('aria-selected') === 'true' || opt.classList.contains('selected') ) {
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
async function toggle(select, toState) {
  select = select instanceof Element ? select : select.target;
  const cs = select._select;
  toState = toState || (cs.opened ? "close" : "open");
  if ( !cs.opened && toState == "open") {
    const rects = select.getBoundingClientRect();
    const nearBottom = (window.innerHeight - rects.y - rects.height / 2) / window.innerHeight <= 0.5;
    select.classList[nearBottom ? "add" : "remove"]("at-bottom");
    select.style.setProperty("--options-offset", ( cs.selectedIndex / cs.options.length ) * -100 + "%");
    cs.selector.setAttribute('aria-expanded', 'true')
    await animationFrame();
    cs.selected?.focus();
    cs.opened = true;
  } else if ( cs.opened && toState == "close" ) {
    cs.selector.setAttribute('aria-expanded', 'false')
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
  toggle(select, 'close');
}

/**
 * Handles keyboard and mouse interactions for the active select.
 *
 * @param {KeyboardEvent|MouseEvent} e Interaction event.
 * @returns {void}
 */
function interactionHandler(e) {
  const select = document.activeElement?.closest(".Custom-Select");
  const cs = select._select;
  const closest = e.target.closest(`.selector, .options > [role="option"]`);
  const isOption = closest.getAttribute('role') == 'option'
  switch (e.key || e.type) {
    case "mouseup":
    case "Enter":
    case " ":
      if ( closest == cs.selector ) toggle(select);
      if ( isOption ) selectOption(select, closest);
      if ( e.type === 'keydown') cs.selector.focus();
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
      toggle(select, "close");
      // TODO: Go to option 1 like a select does on tab when open
      if ( e.key === 'Tab') return;
      cs.selector.focus();
      e.preventDefault();
      break;
  }
}

/**
 * Removes interaction listeners when focus leaves a select entirely.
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
  select.removeEventListener("keydown", interactionHandler);
  select.removeEventListener("mouseup", interactionHandler);
  select.removeEventListener("focusout", blurHandler);
}

/**
 * Attaches interaction handlers when focus enters an enabled select.
 *
 * @param {FocusEvent} e Focus-in event.
 * @returns {void}
 */
function globalFocusHandler(e) {
  let select = (e.target || document).closest(".Custom-Select:not([disabled])")
  if (select) {
    select.addEventListener("keydown", interactionHandler);
    select.addEventListener("mouseup", interactionHandler);
    select.addEventListener("focusout", blurHandler);
  }
}

/**
 * Registers the shared focusin listener used to lazily bind select interactions.
 *
 * @param {HTMLElement} [root=document.body] Root node that should receive the listener.
 * @returns {void}
 */
function addGlobalFocusHandler( root = document.body ){
  root.removeEventListener('focusin', globalFocusHandler);
  root.addEventListener("focusin", globalFocusHandler);
}

export default { init };
