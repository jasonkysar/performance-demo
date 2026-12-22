window.ah = window.ah || {};
const SHEET_ID = 'keystone-component-registry';
const CUSTOM_PROP = '--keystone-component';
const ANIMATION = 'componentAdded';
const KEYFRAMES = `@keyframes ${ANIMATION} {from {tab-size:8.01;} to {tab-size:8;}`;
let componentSheet, componentMap = new Map();

const initMutanimation = () => {
  document.addEventListener('animationstart', componentAddedHandler, false);
  document.head.insertAdjacentHTML('beforeend', `<style id="${SHEET_ID}">${KEYFRAMES}</style>`)
  componentSheet = document.getElementById(SHEET_ID)?.sheet;
}
const componentInited = (el, name) => el._inited || el.classList.contains('ready') || el[`_${name}`];
const componentAddedHandler = ({ animationName, target}) => {
  console.log(animationName)
  if (animationName === ANIMATION ) {
    const name = window.getComputedStyle(target)?.getPropertyValue(CUSTOM_PROP);
    if ( name && !componentInited(target, name) ) {
      const initializer = componentMap.get(name);
      if ( initializer ) initializer(target);
    }
  }
};

window.ah.registerComponent = (name, selector, initializer) => {
  if ( !componentSheet ) initMutanimation();
  if ( componentMap.has(name) ) return;
  
  componentMap.set(name, initializer);
  componentSheet.insertRule(`${selector} {${CUSTOM_PROP}:${name}; animation-name:${ANIMATION};animation-duration: 0.001s;}`, componentSheet.cssRules.length);
};