import { getElementsFromThing } from "./_utils.js?v=1775501138776";

// TODO: simple animation, events?, min-width of options, max-height of options, support for label, error, help text, 
// TODO: destroy fn and handling re-initing existing custom selects
let dropdownCounter = 1000;
let focusHandled = false;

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
    el._dropdown = cs;
    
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

function getSibling(el, direction = 'next', original){
  const sib = el[direction === 'next' ? 'nextElementSibling' : 'previousElementSibling'];
  if ( !sib ) {
    return null;
  } else {
    const isDisabled = sib.disabled || sib.classList.contains('disabled') || sib.getAttribute('disabled') != null;
    return isDisabled ? getSibling(sib, direction, original || el) : sib;
  }
}

function toggle(dropdown, toState) {
  dropdown = dropdown instanceof Element ? dropdown : dropdown.target;
  const cs = dropdown._dropdown;
  toState = toState || (dd.opened ? "close" : "open");
  if ( !dd.opened && toState == "open") {
    const rects = dropdown.getBoundingClientRect();
    const nearBottom = (window.innerHeight - rects.y - rects.height / 2) / window.innerHeight <= 0.5;
    dropdown.classList[nearBottom ? "add" : "remove"]("at-bottom");
    dropdown.style.setProperty("--options-offset", ( dd.selectedIndex / dd.options.length ) * -100 + "%");
    dd.selector.setAttribute('aria-expanded', 'true')
    dd.selected?.focus()
    dd.opened = true;
  } else if ( dd.opened && toState == "close" ) {
    dd.selector.setAttribute('aria-expanded', 'false')
    dd.opened = false;
  }
}

function selectOption(dropdown, option, suppressEvents = false) {
  const cs = dropdown._dropdown;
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

function interactionHandler(e) {
  const dropdown = document.activeElement?.closest(".dropdown");
  const cs = dropdown._dropdown;
  const closest = e.target.closest(`.selector, .options > [role="option"]`);
  const isOption = closest.getAttribute('role') == 'option'
  
  switch (e.key || e.type) {
    case "mouseup":
    case "Enter":
    case " ":
      if ( closest == dd.selector ) toggle(dropdown);
      if ( isOption ) selectOption(dropdown, closest);
      if ( e.type === 'keydown') dd.selector.focus();
      break;
    case "ArrowDown": 
    case "ArrowUp":
      if ( closest == dd.selector ) toggle(dropdown, "open");
      else if ( isOption ) getSibling(closest, e.key === 'ArrowDown' ? 'next' : 'previous')?.focus();
      break;
    case "Escape": 
    case "Tab":
      toggle(dropdown, "close");
      if ( e.key === 'Tab') return;
      dd.selector.focus();
      break;
  }
  e.preventDefault();
}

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

function globalFocusHandler(e) {
  let dropdown = (e.target || document).closest(".dropdown:not([disabled])")
  if (dropdown) {
    dropdown.addEventListener("keydown", interactionHandler);
    dropdown.addEventListener("mouseup", interactionHandler);
    dropdown.addEventListener("focusout", blurHandler);
  }
}

function addGlobalFocusHandler( root = document.body ){
  root.removeEventListener('focusin', globalFocusHandler);
  root.addEventListener("focusin", globalFocusHandler);
}

export default { init };