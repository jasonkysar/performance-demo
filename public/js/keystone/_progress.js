import { setAttributes } from "./_utils.js?v=1780257273388";
import { disabled } from "./_base.js?v=1780257273388";

// const STATES = ['default', 'progress', 'success', 'error'];

function progress(button, state, text) {
  button.dataset.state = state || "default";
  if (state === "progress") {
    button._progress_label = button.getAttribute('aria-label')
    setAttributes(button, {
      "aria-busy": true,
      "aria-label": text || 'Loading',
      "aria-live": "polite",
      "aria-disabled": true
    });
    button.addEventListener('click', disabled);
  } else {
    setAttributes(button, {
      "aria-busy": false,
      "aria-disabled": false,
      "aria-invalid": false
    });
    if ( state ==="error" ) {
      setAttributes(button, {
        "aria-live": "polite",
        "aria-invalid": true,
        "aria-label": text || 'Error'
      });
    } else if ( state === 'success') {
      setAttributes(button, {
        "aria-live": "polite",
        "aria-label": text || 'Success'
      });
    } else {
      setAttributes(button, {
        "aria-live": "off",
        "aria-label": button._progress_label
      });
    }
    button.removeEventListener('click', disabled);
  }
  button.blur();
}

function init(el = ".btn-progress") {
  let buttons =
    typeof el === "string"
      ? document.querySelectorAll(el)
      : el instanceof Element
      ? [el]
      : el;
  
  buttons.forEach( button => {
    if ( !button._progress ) {
      button._progress = progress;
    }
  });
}

export default { progress, init };
