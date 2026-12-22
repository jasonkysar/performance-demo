

// wait: 200, max: 500; call 1: 150, call 2: 300, call: 3: 450, call 4: 600;
function debounce(fn, wait = 150, { leading = false, maxWait = null } = {}) {
  let lastArgs, lastThis, timeoutId, maxTimeoutId, lastInvoked = 0;

  function invoke(){
    lastInvoked = Date.now();
    if ( lastThis ) {
      fn.apply(lastThis, lastArgs);
      lastThis = lastArgs = null;
      timeoutId = clearTimeout(timeoutId);
    } else {
      clearTimeout(maxTimeoutId);
      maxTimeoutId = setTimeout(invoke, maxWait);
    }
  }

  function debounced(...args){
    let now = Date.now();
    lastArgs = args;
    lastThis = this;

    if ( ( leading && !lastInvoked ) 
         || ( maxWait && lastInvoked && now - lastInvoked >= maxWait ) )
           return invoke();

    clearTimeout(timeoutId);
    timeoutId = setTimeout(invoke, wait);
  }

  if ( maxWait ) maxTimeoutId = setTimeout(invoke, maxWait);
  return debounced;
}


function throttle(fn, wait = 150, { leading = true, trailing = true } = {}) {
  let lastArgs, lastThis, lastInvokeTime = 0;

  function throttled(...args) {
    const now = Date.now();
    const remaining = wait - (now - lastInvokeTime);
    if ( (leading && !lastInvokeTime ) || remaining <= 0 ) {
      lastInvokeTime = now;
      if ( remaining <= 0 ) lastArgs = lastThis = null;
      return fn.apply(this, args);
    } else {
      lastArgs = args;
      lastThis = this;
    }
  }

  throttled.flush = () => {
    if (lastArgs) fn.apply(lastThis, lastArgs);
    lastArgs = lastThis = null;
  };
  throttled.cancel = () => (lastArgs = lastThis = null);
  return throttled;
}


function rateLimited(fn, wait = 150, { leading = false, trailing = false, maxWait = null, maxCalls = null, accumulate = false } = {}) {
  let lastArgs, lastThis, batches, timeoutId, maxTimeoutId, calls = 0, lastInvoked = 0;

  function invoke(){
    lastInvoked = Date.now();
    if ( lastThis ) {
      if ( accumulate && batches.length ) {
        const lastBatch = batches
        fn.call(lastThis, lastBatch);
        batches = [];
      } else {
        fn.apply(lastThis, lastArgs);
      }
      lastThis = lastArgs = null;
      if ( wait > 0 ) timeoutId = clearTimeout(timeoutId);
      if ( maxCalls ) calls = 0;
    } else {
      if ( maxWait ) {
        clearTimeout(maxTimeoutId);
        maxTimeoutId = setTimeout(invoke, maxWait);
      }
    }
  }

  function waiting(...args){
    let now = Date.now();
    lastArgs = args;
    lastThis = this;
    calls++;

    if ( leading && !lastInvoked ) return invoke();
    if ( maxWait && lastInvoked && now - lastInvoked >= maxWait ) return invoke();
    if ( maxCalls && calls > maxCalls ) return invoke();
    if ( wait > 0 ) {
      if ( accumulate ) batches.push(lastArgs);
      clearTimeout(timeoutId);
      timeoutId = setTimeout(invoke, wait);
      return;
    }
    
    if ( trailing ) invoke();
  }

  if ( accumulate ) batches = [];
  if ( maxWait ) maxTimeoutId = setTimeout(invoke, maxWait);
  
  waiting.cancel = () => {
    clearTimeout(timeoutId);
    if ( maxWait ) clearTimeout(maxTimeoutId);
    lastThis = lastArgs = null;
    if ( accumulate ) batches = [];
    if ( maxCalls ) calls = 0;
  }

  waiting.flush = () => invoke();

  return waiting;
}

function debouncer(fn, wait, options = { leading: false, maxWait: null }){
  const opts = Object.assign({}, options );
  return rateLimited(fn, wait, opts);
}

function throttle(fn, wait, options = { leading: true, trailing: true }){
  const opts = Object.assign({}, { maxWait: wait }, options );
  return rateLimited(fn, -1, opts);
}

function accumulate(fn, wait, options = { leading: false }){
  const opts = Object.assign({}, options, { accumulate: true });
  return rateLimited(fn, wait, opts);
}

class RateLimiter {
  lastInvoked; lastArgs; timeoutId; calls = 0;

  constructor(opts = {}) {
    this.opts = opts;
    if ( opts.isAccumulator ) this.batch = [];
    if ( opts.maxWait ) this.maxTimeoutId = setTimeout(this.invoke, opts.maxWait);
    
    this.caller.cancel = this.cancel;
    this.caller.flush = this.flush;
  }

  invoke = ()=>{
    const opts = this.opts;
    this.lastInvoked = Date.now();
    if ( this.lastArgs ) {
      if ( opts.isAccumulator && this.batch.length ) {
        const lastBatch = this.batch
        opts.fn.call(this, lastBatch);
        this.batch = [];
      } else {
        opts.fn.apply(this, this.lastArgs);
      }
      this.lastArgs = null;
      if ( opts.wait > 0 ) clearTimeout(this.timeoutId);
      if ( opts.maxCalls ) this.calls = 0;
    } 
    if ( opts.maxWait ) {
      clearTimeout(this.maxTimeoutId);
      this.maxTimeoutId = setTimeout(this.invoke, opts.maxWait);
    }
  }

  caller = (...args) => {
    const now = Date.now();
    const opts = this.opts;
    this.calls++;
    this.lastArgs = args;

    if ( opts.leading && !this.lastInvoked ) return invoke();
    if ( opts.maxWait && this.lastInvoked && now - lastInvoked >= opts.maxWait ) return invoke();
    if ( opts.maxCalls && this.calls > opts.maxCalls ) return invoke();
    if ( opts.wait > 0 ) {
      if ( opts.isAccumulator ) this.batch.push(args);
      clearTimeout(this.timeoutId);
      this.timeoutId = setTimeout(this.invoke, opts.wait);
      return;
    }
    
    if ( opts.trailing ) this.invoke();
  }

  flush = () => {
    this.invoke();
  }

  cancel = ()=> {
    this.lastArgs = null;
    clearTimeout(this.timeoutId);
    if ( this.opts.maxWait ) clearTimeout(this.maxTimeoutId);
    if ( this.opts.maxCalls ) calls = 0;
    if ( this.isAccumulator ) this.batch = [];
  }
}

class RateLimiterDemo extends RateLimiter {
  constructor(opts = {}) {
    super(opts);
    // this._caller = super.caller;
    // this._invoke = super.invoke;
    this.notInvokedTimeoutId;
    this.notInvokedFn = opts.notInvokedFn;
    // console.log(this.notInvokedFn);
  }

  invoke = () => { 
    if ( this.lastArgs ) clearTimeout(this.notInvokedTimeoutId);
    super.invoke();
  }

  caller = (...args) => {
    if ( this.notInvokedFn ) this.notInvokedTimeoutId = setTimeout(this.notInvokedFn, 20);
    super.caller.apply(this, args);
  }
}

function debouncer(fn, wait, options){
  const opts = Object.assign({}, { leading: false, maxWait: null }, options);
  return new RateLimiter({fn, wait, opts }).caller
}

function throttle(fn, wait, options){
  const opts = Object.assign({}, { maxWait: wait, leading: true, trailing: true }, options);
  return RateLimiter(fn, -1, opts );
}

function accumulate(fn, wait, options){
  const opts = Object.assign({}, { leading: false, isAccumulator: true }, options);
  return RateLimiter(fn, wait, opts);
}

function debouncer(fn, wait, options){
  const opts = Object.assign({}, { leading: false, maxWait: null }, options);
  return new RateLimiterDemo({fn, wait, opts }).caller
}

function throttle(fn, wait, options){
  const opts = Object.assign({}, { maxWait: wait, leading: true, trailing: true }, options);
  return RateLimiterDemo(fn, -1, opts );
}

function accumulate(fn, wait, options){
  const opts = Object.assign({}, { leading: false, isAccumulator: true }, options);
  return RateLimiterDemo(fn, wait, opts);
}

function fetchDebouncer(fn, wait = 150, { maxWait = null } = {}) {
  let timeoutId, maxTimeoutId, controller, lastArgs, lastThis;
  let queuedPromise, queuedResolve, queuedReject, activeReject;

  function abortError() {
    const error = new Error("The operation was aborted.");
    error.name = "AbortError";
    return error;
  }

  function rejectQueued() {
    if ( queuedReject ) queuedReject(abortError());
    queuedPromise = queuedResolve = queuedReject = null;
  }

  function abortActive() {
    if ( controller ) {
      controller.abort();
      controller = null;
    }
    if ( activeReject ) {
      activeReject(abortError());
      activeReject = null;
    }
  }

  function invoke() {
    clearTimeout(timeoutId);
    clearTimeout(maxTimeoutId);
    timeoutId = maxTimeoutId = null;

    if ( !lastArgs ) return Promise.resolve();

    const args = lastArgs;
    const context = lastThis;
    const promise = queuedPromise;
    const resolve = queuedResolve;
    const reject = queuedReject;

    lastArgs = lastThis = queuedPromise = queuedResolve = queuedReject = null;
    abortActive();

    const currentController = new AbortController();
    controller = currentController;
    activeReject = reject;

    let result;
    try {
      result = fn.apply(context, args.concat(currentController.signal));
    } catch ( error ) {
      if ( controller === currentController ) {
        controller = activeReject = null;
      }
      reject(error);
      return promise;
    }

    Promise.resolve(result).then(
      value => {
        if ( controller !== currentController ) return;
        controller = activeReject = null;
        resolve(value);
      },
      error => {
        if ( controller !== currentController ) return;
        controller = activeReject = null;
        reject(error);
      }
    );

    return promise;
  }

  function debounced(...args) {
    abortActive();
    rejectQueued();

    lastArgs = args;
    lastThis = this;
    queuedPromise = new Promise((resolve, reject) => {
      queuedResolve = resolve;
      queuedReject = reject;
    });
    queuedPromise.catch(() => {});

    clearTimeout(timeoutId);
    timeoutId = setTimeout(invoke, wait);
    if ( maxWait && !maxTimeoutId ) maxTimeoutId = setTimeout(invoke, maxWait);

    return queuedPromise;
  }

  debounced.cancel = () => {
    clearTimeout(timeoutId);
    clearTimeout(maxTimeoutId);
    timeoutId = maxTimeoutId = lastArgs = lastThis = null;
    rejectQueued();
    abortActive();
  }

  debounced.flush = () => invoke();

  return debounced;
}


// function RateLimiter(opts = {}) {
//   let lastInvoked, lastArgs, timeoutId, maxTimeoutId, batch, calls = 0;

//   if ( opts.isAccumulator ) batch = [];
//   if ( opts.maxWait ) maxTimeoutId = setTimeout(invoke, opts.maxWait);
  
//   function invoke() {
//     lastInvoked = Date.now();
//     if ( lastArgs ) {
//       if ( opts.isAccumulator && batch.length ) {
//         const lastBatch = batch
//         opts.fn.call(this, lastBatch);
//         batch = [];
//       } else {
//         opts.fn.apply(this, lastArgs);
//       }
//       lastArgs = null;
//       if ( opts.wait > 0 ) clearTimeout(timeoutId);
//       if ( opts.maxCalls ) calls = 0;
//     } 
//     if ( opts.maxWait ) {
//       clearTimeout(maxTimeoutId);
//       maxTimeoutId = setTimeout(invoke, opts.maxWait);
//     }
//   }

//   function caller(...args) {
//     const now = Date.now();
//     calls++;
//     lastArgs = args;

//     if ( opts.isAccumulator ) batch.push(args);
//     if ( opts.leading && !lastInvoked ) return invoke();
//     if ( opts.maxWait && lastInvoked && now - lastInvoked >= opts.maxWait ) return invoke();
//     if ( opts.maxCalls && calls > opts.maxCalls ) return invoke();
//     if ( opts.wait > 0 ) {
//       clearTimeout(timeoutId);
//       timeoutId = setTimeout(invoke, opts.wait);
//       return;
//     }
    
//     if ( opts.trailing ) invoke();
//   }

//   flush = () => invoke();

//   cancel = ()=> {
//     lastArgs = null;
//     clearTimeout(timeoutId);
//     if ( opts.maxWait ) clearTimeout(maxTimeoutId);
//     if ( opts.maxCalls ) calls = 0;
//     if ( opts.isAccumulator ) batch = [];
//   }

//   caller.cancel = this.cancel;
//   caller.flush = this.flush;

//   return caller;
// }
