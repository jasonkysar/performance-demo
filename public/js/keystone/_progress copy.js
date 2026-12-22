import { setAttributes } from "./_utils.js";
import { KeystoneItems } from "./_base.js";

// TODO: Add Global Init


const PUBLIC_METHODS = ['off', 'progress', 'success', 'error']

function progress(button, state, loadingText) {
  button = typeof button === "string" ? document.querySelector(button) : button;
  button.dataset.state = state || "default";
  if (state === "progress") {
    button._progress_label = button.getAttribute('aria-label')
    button.removeEventListener('click', KeystoneItems.disabled);
    setAttributes(button, {
      "aria-busy": true,
      "aria-label": loadingText || 'Loading',
      "aria-disabled": true
    });
  } else {
    setAttributes(button, {
      "aria-busy": false,
      "aria-label": button._progress_label,
      "aria-disabled": false
    });
    button.removeEventListener('click', KeystoneItems.disabled);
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

// let progressButtons = document.querySelectorAll('.btn-progress');
// progressButtons.forEach( btn => {
//   btn.addEventListener('click', () => {
//     progress(btn, "progress");
//     setTimeout(progress, 2000, btn, "success");
//     setTimeout(progress, 4000, btn, "default");
//   });
// });

document.body.addEventListener('click', e => { 
  let btn = e.target.closest('.btn-progress');
  if ( !btn ) return;
  progress(btn, "progress");
  setTimeout(progress, 2000, btn, "success");
  setTimeout(progress, 4000, btn, "default");
});

KeystoneItems.prototype.progress = progress;