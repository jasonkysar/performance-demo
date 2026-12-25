/**
 * Delays invocation until calls stop for `wait` milliseconds, using the latest arguments
 * and receiver. Returns the most recent callback result until another invocation occurs.
 * With leading and trailing enabled, a single call invokes only on the leading edge.
 * @param {Function} fn Callback to debounce.
 * @param {number} [wait=150] Quiet period in milliseconds.
 * @param {Object} [options] Invocation timing.
 * @param {boolean} [options.leading=false] Invoke at the start of each burst.
 * @param {boolean} [options.trailing=true] Invoke after the quiet period when work is pending.
 * @param {number} [options.maxWait] Maximum delay during sustained calls; at least `wait`.
 * @returns {Function & {cancel: Function, flush: Function}} Wrapper with cancel/flush methods.
 */
export default function debounce(fn, wait = 150, { leading = false, trailing = true, maxWait } = {}) {
  let timer, lastArgs, lastThis, lastCallTime, result;
  let lastInvokeTime = 0;
  const limited = maxWait != null;
  if (limited) maxWait = Math.max(wait, maxWait);

  function invoke(time) {
    const args = lastArgs;
    const receiver = lastThis;
    lastArgs = lastThis = undefined;
    lastInvokeTime = time;
    result = fn.apply(receiver, args);
    return result;
  }

  function shouldInvoke(time) {
    const sinceCall = time - lastCallTime;
    return lastCallTime === undefined || sinceCall >= wait || sinceCall < 0 ||
      (limited && time - lastInvokeTime >= maxWait);
  }

  function finish(time) {
    timer = undefined;
    if (trailing && lastArgs) return invoke(time);
    lastArgs = lastThis = undefined;
    return result;
  }

  function expire() {
    const time = Date.now();
    if (shouldInvoke(time)) return finish(time);
    const remaining = wait - (time - lastCallTime);
    timer = setTimeout(expire, limited ? Math.min(remaining, maxWait - (time - lastInvokeTime)) : remaining);
  }

  function debounced(...args) {
    if (!leading && !trailing) return result;
    const time = Date.now();
    const ready = shouldInvoke(time);
    lastArgs = args;
    lastThis = this;
    lastCallTime = time;

    if (ready) {
      if (timer === undefined) {
        lastInvokeTime = time;
        timer = setTimeout(expire, wait);
        return leading ? invoke(time) : result;
      }
      // A delayed event loop may receive another call before the max-wait timer runs.
      if (limited) {
        clearTimeout(timer);
        timer = setTimeout(expire, wait);
        return invoke(time);
      }
    }
    if (timer === undefined) timer = setTimeout(expire, wait);
    return result;
  }

  /** Cancel pending delivery and make the next call eligible for a new leading edge. */
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = lastArgs = lastThis = lastCallTime = undefined;
    lastInvokeTime = 0;
  };

  /** Deliver pending trailing work now and return the latest result, without leaving a timer. */
  debounced.flush = () => {
    if (timer === undefined) return result;
    clearTimeout(timer);
    return finish(Date.now());
  };

  return debounced;
}
