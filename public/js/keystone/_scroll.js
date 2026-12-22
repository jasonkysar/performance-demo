
import throttle from "./utilities/throttle";
import debounce from "./utilities/debounce";

document.addEventListener('scroll', throttle( e => {
  document.dispatchEvent(new CustomEvent('scrolled', { detail: e }));
}, 150, { trailing: true }));

window.addEventListener('resize', debounce(e => {
  window.dispatchEvent(new CustomEvent('resized', { detail: e }));
}, 150, { maxWait: 600 }));
