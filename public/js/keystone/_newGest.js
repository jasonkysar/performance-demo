// WIP - Gesture Library Improved

const PASSIVE_TRUE = { passive: true }, PASSIVE_FALSE = { passive: false };
const LONG_TAP_MS = 750;
const DOUBLE_TAP_MS = 250;
const GEST_EVENTS = new Set([
  'touchstart', 'multipointstart', 'multipointend', 'pinch', 'swipe', 'tap', 'doubletap', 'longtap', 'singletap', 'pressmove', 'twofingerpressmove', 'touchmove', 'touchend', 'touchcancel'
]);

class GestClass {
  #pointers = new Set();
  #primary = {};
  #secondary = {};
  #current = { x: null, y: null, event: null };
  #previous = { x: null, y: null, event: null, time: null };
  #time = {};
  #events = new Set();
  #pendingEvent = null;
  #state = { last: null, startDist: null, pinchStartLen: null, zoom: 1, previous: {}, delta: null, preTapPosition: {}, isDoubleTap: null, preventTap: null; };
  #timers = { tap: null, single: null, long: null, swipe: null };
  
  #addData(obj, x, y) {
    obj.px = pointer.x;
    obj.py = pointer.y;
    obj.x = x;
    obj.y = y;
  }

  #dispatch(type, detail) {
    this.el.dispatchEvent(new CustomEvent(type, { detail }));
  }

  #cancelTimer(timer){
    if ( !timer ) for ( t in this.#timers ) this.#timers[t] = clearTimeout(this.#timers[t]);
    else this.#timers[timer] = clearTimeout(this.#timers[timer]);
  }

  #swipeDirection (x1, x2, y1, y2) {
    return Math.abs(x1 - x2) >= Math.abs(y1 - y2) ? (x1 - x2 > 0 ? 'Left' : 'Right') : (y1 - y2 > 0 ? 'Up' : 'Down');
  }

  #getDistance(){
    if (this.#pointers.size !== 2) return null;
    const [p1, p2] = [...this.#pointers.values()];
    return Math.hypot(p1.clientX - p2.clientX, p1.clientY - p2.clientY);
  }

  #addListener(){
    this._origAdd = this._origAdd ?? this.el.addEventListener.bind(this.el);
    this.el.addEventListener = (type, listener, options) => {
      if ( GEST_EVENTS.has(type) && !this.#events.has(type) ) {
        this.#events.add(type);
        if ( this.#events.size === 1 ) this._addPointerListeners();
      } else {
        return this._origAdd(type, listener, options);
      }
    };
  }

  #removeListener(){
    this._origRemove = this._origRemove ?? this.el.removeEventListener.bind(this.el);
    this.el.addEventListener = (type, listener, options) => {
      if ( GEST_EVENTS.has(type) && this.#events.has(type) ) {
        this.#events.delete(type);
        if ( this.#events.size === 0) this._removePointerListeners();
      } else {
        return this._origRemove(type, listener, options);
      }
    };
  }

  #onPointerDown(event) {
    let pid = event.pointerId, 
        now = Date.now();
        pointer = pid === 1 ? this.#primary : this.#secondary,
        x, y, preTapPosition, delta;
    
    // Don't add to the pointers, if more than 2 touch points
    if ( pid > 2 ) return;
    this.el.setPointerCapture?.(pid);

    pointer.x = event.pageX;
    pointer.y = event.pageY;

    if ( pid === 1) {
      x = event.pageX;
      y = event.pageY;
      this.#time.now = Date.now();
      delta = this.#time.last ? this.#time.now - this.#time.last : 0;
      
      this.#dispatch('touchstart', { originalEvent: event });
    }
    
    if ( this.#last && this.#last.pointerId === event.pointerId ) {
      let diff = this.#last.time - now;
      let dist = Math.hypot(this.#last.x - x, this.#last.y - y);
      if ( diff > 0 && diff <= DOUBLE_TAP_MS && dist < 43 ) {
        this.#state.isDoubleTap = true;
        this.#cancelTimer('single');
      }
    }

    this.#timers.long = setTimeout(() => { 
      this.#dispatch('longtap', { originalEvent: event }); 
      this.#state.preventTap = true; 
    }, 750);

    this.#last = { pointerId: event.pointerId, x: event.pageX, y: event.pageY, time: now };
    this.#time.delta = delta;
    this.#time.last = this.#time.now;
    this.#state.preventTap = false;

    if ( this.#pointers.size >= 2 ) {
      if (!this.#secondary) return;
      this.#pinching = { x: this.#secondary.x - this.#primary.x, y: this.#secondary.y - this.#primary.y };
      this.#pinch.length = Math.hypot(this.#pinching.x, this.#pinching.y);
    }
  }

  #onPointerMove(event) {
    const pid = event.pointerId;
    if (this.options.preventDefault) event.preventDefault();
    // this.#pointers[pid] = event;
    const primary = this.#pointers[pid];
    if ( !primary ) return;
    if ( this.#raf ) return;

    this.#pendingEvent = event;
    this.#raf = requestAnimationFrame(() => {
      const pendingEvent = this.#pendingEvent; 
      this.#pendingEvent = null; 
      this.#raf = null;

      const currentX = primary.x;
      const currentY = primary.y;
      this.isDoubleTap = false;

      if ( this.#primary && this.#secondary ) {
        const v = { x: this.#secondary.x - this.#primary.x, y: this.#secondary.y - this.#primary.y };

        if (this.#state.previous.x !== null) {
          if (this.pinchStartLen > 0) {
            pendingEvent.zoom = Math.hypot(v.x, v.y) / this.#state.pinchStartLen;
            this.#dispatch('pinch', { originalEvent: e, zoom: e.zoom });
          }
        }
        this.#state.previous.x = v.x; 
        this.#state.previous.y = v.y;

        if (this.x2 && this.sx2 ) {
          e.deltaX = (currentX - this.x2 + second.pageX - this.sx2) / 2;
          e.deltaY = (currentY - this.y2 + second.pageY - this.sy2) / 2;
        } else { 
          e.deltaX = 0; 
          e.deltaY = 0; 
        }
        this.#dispatch('twofingerpressmove', { originalEvent: e, deltaX: e.deltaX, deltaY: e.deltaY });
        this.sx2 = second.pageX; 
        this.sy2 = second.pageY;
      } else {
        if (this.x2 !== null) {
          e.deltaX = currentX - this.x2; 
          e.deltaY = currentY - this.y2;
          const movedX = Math.abs(this.x1 - this.x2), 
                movedY = Math.abs(this.y1 - this.y2);
          if (movedX > 10 || movedY > 10) this.#preventTap = true;
        } else { e.deltaX = 0; e.deltaY = 0; }
        this.#dispatch('pressmove', { originalEvent: e, deltaX: e.deltaX, deltaY: e.deltaY });

      }

      this.#dispatch('touchmove', { originalEvent: e, deltaX: e.deltaX || 0, deltaY: e.deltaY || 0 });
      this.#cancelTimer('long');
      this.x2 = currentX;
      this.y2 = currentY;
    });
  }

  #onPointerUp(event) {
    this.#pointers.delete(event.pointerId);
    if (this.#raf) { 
      cancelAnimationFrame(this.#raf); 
      this.#raf = null = this.#pendingEvent = null; 
    }
    this.#cancelTimer('long');

    if (this.#pointers.size < 2) { 
      this.sx2 = this.sy2 = null; 
    }

    this.now = Date.now();
    let isSwipe = false;

    if ((this.x2 !== null && Math.abs(this.x1 - this.x2) > 30) || (this.y2 !== null && Math.abs(this.y1 - this.y2) > 30)) {
      const direction = this.#swipeDirection(this.x1, this.x2, this.y1, this.y2);
      this.#timers.swipe = setTimeout(() => this.#dispatch('swipe', { originalEvent: event, direction }), 0);
      isSwipe = true;
    }

    if (!isSwipe) {
      if (!this.#preventTap) {
        this.#timers.tap = setTimeout(() => this.#dispatch('tap', { originalEvent: event }), 0);
      }
      if (this.isDoubleTap) {
        this.#dispatch('doubletap', { originalEvent: event });
        this.isDoubleTap = false;
        this.#cancelTimer('single');
      } else {
        this.#timers.single = setTimeout(() => this.#dispatch('singletap', { originalEvent: event }), 250);
      }
    }

    this.#dispatch('touchend', { originalEvent: event });
    this.#state.previous.x = this.#state.previous.y = 0; 
    this.x1 = this.x2 = this.y1 = this.y2 = null;
  }

  #onPointerCancel(event) {
    this.#pointers[0] = this.#pointers[1] = null; 
    this.#cancelTimer(); 
    this.#dispatch('touchcancel', { originalEvent: event }); 
  }

  constructor (el, options = {}) {
    this.el = el
    this.options = Object.assign({ preventDefault: false }, options);
  }
}

function Gest(el, options = PASSIVE_FALSE){
 el = typeof el === 'string' ? document.querySelector(el) : el;
 el._gest = GestClass(el, options);
}

export default Gest;