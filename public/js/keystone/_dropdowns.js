import { animationFrame } from "./_utils.js";
import { getElementsFromThing } from "./_utils.js?v=1780256303282";

// TODO: simple animation, events?, min-width of options, max-height of options, support for label, error, help text, 
// TODO: destroy fn and handling re-initing existing custom selects
let dropdownCounter = 1000;
let focusHandled = false;

/**
 * Initializes `.Dropdown` widgets and stores their runtime config on the element.
 *
 * @param {import("./_utils.js").Thing} selector Element, collection, or selector string to initialize.
 * @returns {void}
 */
function init(selector) {
  let elements = getElementsFromThing(selector);
  if ( !focusHandled ) addGlobalFocusHandler()
  elements.forEach( el => {
    let dd = {
      el: el,
      id: el.id || `drodpdown-${dropdownCounter}`,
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
    dd.options = dd.optionsEl.children;
    dd.update = dd.select;
    el._dropdown = dd;
    
    dd.selector.id = dd.selector.id || `${dd.id}-selector`;
    dd.optionsEl.id = dd.optionsEl.id || `${dd.id}-options`;
    dd.selector.setAttribute('aria-haspopup', 'true');
    dd.selector.setAttribute('aria-expanded', 'false');
    dd.optionsEl.setAttribute('aria-labelledby', dd.selector.id);
    dd.el.setAttribute('aria-controls', dd.optionsEl.id);
    for ( let i =0; i < dd.options.length; i++) {
      const opt = dd.options[i];
      opt.setAttribute('tabindex', '-1');
      if ( opt.getAttribute('aria-selected') === 'true' || opt.classList.contains('selected') ) {
        dd.selectedIndex = i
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
 * Opens or closes a dropdown menu.
 *
 * Accepts either the dropdown element itself or an event whose target is inside it.
 *
 * @param {Element|Event} dropdown Dropdown element or related event.
 * @param {"open"|"close"} [toState] Explicit target state. Defaults to toggling.
 * @returns {void}
 */
async function toggle(dropdown, toState) {
  dropdown = dropdown instanceof Element ? dropdown : dropdown.target;
  const dd = dropdown._dropdown;
  toState = toState || (dd.opened ? "close" : "open");
  if ( !dd.opened && toState == "open") {
    const rects = dropdown.getBoundingClientRect();
    const nearBottom = (window.innerHeight - rects.y - rects.height / 2) / window.innerHeight <= 0.5;
    dropdown.classList[nearBottom ? "add" : "remove"]("at-bottom");
    dropdown.style.setProperty("--options-offset", ( dd.selectedIndex / dd.options.length ) * -100 + "%");
    dd.selector.setAttribute('aria-expanded', 'true')
    await animationFrame();
    dd.selected?.focus();
    dd.opened = true;
  } else if ( dd.opened && toState == "close" ) {
    dd.selector.setAttribute('aria-expanded', 'false')
    dd.opened = false;
  }
}

/**
 * Updates the selected option and syncs the hidden input plus DOM state.
 *
 * `option` may be an option element or a raw option value. When events are not
 * suppressed, both `change` and `input` are dispatched from the backing input.
 *
 * @param {Element} dropdown Root `.Dropdown` element.
 * @param {Element|string|null|undefined} option Option element or option value.
 * @param {boolean} [suppressEvents=false] Whether to skip input/change events.
 * @returns {void}
 */
function selectOption(dropdown, option, suppressEvents = false) {
  const dd = dropdown._dropdown;
  let newValue = dd.input.value, optIndex = 0;
  if ( option instanceof Element ) {
    newValue = option.dataset.value || option.value;
  } else {
    newValue = option ? option : dd.input.value;
    option = Array.from(dd.options).find(opt => opt.dataset.value == newValue || opt.value == newValue );
  } 
  
  if ( !option || option.disabled || option.classList.contains('disabled') || newValue == dd.value ) return;
  
  for (optIndex; optIndex < dd.options.length; optIndex++ ) {
    const opt = dd.options[optIndex];
    if ( opt.dataset.value == newValue || opt.value == newValue ) {
      option = opt;
      break;
    }
  } 
  dd.input.value = dd.value = dropdown.value = dropdown.dataset["value"] = newValue;
  
  dd.selected?.removeAttribute('aria-selected');
  dd.selected = option;
  dd.selector.innerHTML = option.innerHTML;
  dd.selected.setAttribute('aria-selected', 'true');
  dd.selectedIndex = optIndex
  
  if ( !suppressEvents ) {
    dd.input.dispatchEvent(new Event("change", { bubbles: true }));
    dd.input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  toggle(dropdown, 'close');
}

/**
 * Handles keyboard and mouse interactions for the active dropdown.
 *
 * @param {KeyboardEvent|MouseEvent} e Interaction event.
 * @returns {void}
 */
function interactionHandler(e) {
  const dropdown = document.activeElement?.closest(".Dropdown");
  const dd = dropdown._dropdown;
  const closest = e.target.closest(`.selector, .options > [role="option"]`);
  const isOption = closest.getAttribute('role') == 'option'
  switch (e.key || e.type) {
    case "mouseup":
    case "Enter":
    case " ":
      if ( closest == dd.selector ) toggle(dropdown);
      if ( isOption ) selectOption(dropdown, closest);
      if ( e.type === 'keydown') dd.selector.focus();
      e.preventDefault();
      break;
    case "ArrowDown": 
    case "ArrowUp":
      if ( closest == dd.selector ) toggle(dropdown, "open");
      else if ( isOption ) getSibling(closest, e.key === 'ArrowDown' ? 'next' : 'previous')?.focus();
      e.preventDefault();
      break;
    case "Escape": 
    case  "Tab":
      toggle(dropdown, "close");
      // TODO: Go to option 1 like a select does on tab when open
      if ( e.key === 'Tab') return;
      dd.selector.focus();
      e.preventDefault();
      break;
  }
}

/**
 * Removes interaction listeners when focus leaves a dropdown entirely.
 *
 * @param {FocusEvent} e Focus transition event.
 * @returns {void}
 */
function blurHandler(e) {
  let dropdown = e.currentTarget;
  if (e.relatedTarget && dropdown.contains(e.relatedTarget)) {
    e.stopPropagation();
    return;
  }
  toggle(dropdown, "close");
  dropdown.removeEventListener("keydown", interactionHandler);
  dropdown.removeEventListener("mouseup", interactionHandler);
  dropdown.removeEventListener("focusout", blurHandler);
}

/**
 * Attaches interaction handlers when focus enters an enabled dropdown.
 *
 * @param {FocusEvent} e Focus-in event.
 * @returns {void}
 */
function globalFocusHandler(e) {
  let dropdown = (e.target || document).closest(".Dropdown:not([disabled])")
  if (dropdown) {
    dropdown.addEventListener("keydown", interactionHandler);
    dropdown.addEventListener("mouseup", interactionHandler);
    dropdown.addEventListener("focusout", blurHandler);
  }
}

/**
 * Registers the shared focusin listener used to lazily bind dropdown interactions.
 *
 * @param {HTMLElement} [root=document.body] Root node that should receive the listener.
 * @returns {void}
 */
function addGlobalFocusHandler( root = document.body ){
  root.removeEventListener('focusin', globalFocusHandler);
  root.addEventListener("focusin", globalFocusHandler);
}

export default { init };
