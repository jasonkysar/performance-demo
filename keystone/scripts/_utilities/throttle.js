import debounce from './debounce.js?v=version';

/**
 * Limits invocation to once per `wait` milliseconds, preserving the latest arguments
 * and receiver for trailing delivery. A lone leading call has no duplicate trailing call.
 * @param {Function} fn Callback to throttle.
 * @param {number} [wait=150] Minimum invocation interval in milliseconds.
 * @param {Object} [options] Invocation timing.
 * @param {boolean} [options.leading=true] Invoke at the start of a burst.
 * @param {boolean} [options.trailing=true] Deliver the last skipped call at the end of an interval.
 * @returns {Function & {cancel: Function, flush: Function}} Wrapper with debounce's cancel/flush methods.
 */
export default function throttle(fn, wait = 150, { leading = true, trailing = true } = {}) {
  return debounce(fn, wait, { leading, trailing, maxWait: wait });
}
