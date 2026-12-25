/**
 * @typedef {Object} AnimationPreset
 * @property {PropertyIndexedKeyframes | Keyframe[]} keyframes
 * @property {KeyframeAnimationOptions} [timing]
 */

/** @type {Record<string, AnimationPreset>} */
const ANIMATION_PRESETS = {
  'fade-in': { keyframes: { opacity: [0, 0, 1], maxHeight: [0, 0, '500px' ] }, timing: { duration: 400 } },
  'fade-out': { keyframes: { opacity: [1, 0, 0], maxHeight: ['500px', '500px', 0 ]}, timing: { duration: 400 } },
  'slide-in-left': { keyframes: { opacity: [0, 1], transform: ['translateX(100%)', 'translateX(0)'] }, timing: { duration: 200 } },
}

// const ANIMATION_PRESETS = {
//   'fade-in': { pre: { maxHeight: '500px' }, keyframes: { opacity: [0, 0, 1], scale: ['1 0', '1 0', '1' ] }, timing: { duration: 400 } },
//   'fade-out': { keyframes: { opacity: [1, 0, 0], scale: ['1', '1', '0 1' ]}, timing: { duration: 400 } },
// }


/** @type {KeyframeAnimationOptions} */
const DEFAULT_TIMING = {
  duration: 300,
  iterations: 1,
  fill: 'forwards'
};

/**
 * Run a Web Animations API sequence using a named preset or inline definition.
 * @param {Element} el
 * @param {string | AnimationPreset} anim
 * @returns {Animation | Promise<{error: string}>}
 */
export const animate = (el, anim) => {
  if ( typeof anim == 'string') anim = ANIMATION_PRESETS[anim];
  if ( !anim ) throw new Error('No animation preset found');
  let keyframes = Object.assign({}, anim.keyframes);
  let compStyles;
  for ( let prop in keyframes) {
    let values = keyframes[prop];
    for ( let i = 0; i < values.length; i++) {
      let v = values[i];
      if ( typeof v === 'string' && v.startsWith('c:')) {
        if ( !compStyles ) compStyles = window.getComputedStyle(el);
        values[i] = compStyles[v.split(':')[1]]
      }
    }
  }
  return el.animate(keyframes, Object.assign({}, DEFAULT_TIMING, anim.timing));
}
