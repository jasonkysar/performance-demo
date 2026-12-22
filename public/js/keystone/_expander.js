import { getElementsFromThing } from "./_utils.js?v=1780257273388";

const supportsDiscrete = CSS.supports('selector(::details-content)');

if ( !supportsDiscrete ) {
  document.documentElement.classList.add('ks-content-styling-not-supported');
  ah.ready(init);
}
  

// function init(){
//   if ( !supportsDiscrete ) {
//     document.querySelectorAll(`.Expander.${ah.isMobile ? 'm' : 'd'}-discreet:not([open])`).forEach(el => {
//       el.setAttribute('open', '');
//     });
//   }
// }

function init(els){
  els = getElementsFromThing(els || '.Expander');
  els.forEach( el => {
    if ( el.getAttribute('open') === null ) {
      if (ah.isMobile && el.matches('m-discreet')) {
      el.setAttribute('open', '');
      } else if (ah.isDesktop && el.matches('d-discreet') ) {
        el.setAttribute('open', '');
      }
    }
    el._expander = { initialized: true };
  })
}

export default { init }


// // fix for older browsers and for screen readers

// const toggle = (el, dir) {
//   dir = dir || 
// }

// const init = (els) => {
//   getElementsFromThing(el).forEach(el => {
    
//   })

