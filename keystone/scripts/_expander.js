import { getElementsFromThing } from "./_utils.js?v=version";

const supportsDiscrete = CSS.supports('selector(::details-content)');
const isMobile = window.matchMedia('(max-width: 767.98px)');

if ( !supportsDiscrete ) {
  document.documentElement.classList.add('ks-content-styling-not-supported');
  ah.ready(init);
}

function init(els){
  els = getElementsFromThing(els || '.Expander');
  els.forEach( el => {
    if ( el.getAttribute('open') === null ) {
      if ( isMobile && el.matches('.m-discreet')) {
      el.setAttribute('open', '');
      } else if ( !isMobile && el.matches('.d-discreet') ) {
        el.setAttribute('open', '');
      }
    }
    el._expander = { initialized: true };
  })
}

export default { init }