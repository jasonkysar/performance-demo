// WIP - Gesture Library

const PASSIVE_TRUE = { passive: true }, PASSIVE_FALSE = { passive: false };

const getLen = v => Math.hypot(v.x, v.y);
const swipeDirection = (x1, x2, y1, y2) => Math.abs(x1 - x2) >= Math.abs(y1 - y2) ? (x1 - x2 > 0 ? 'Left' : 'Right') : (y1 - y2 > 0 ? 'Up' : 'Down');
const GEST_EVENTS = new Set(['touchstart','multipointstart','multipointend','pinch','swipe','tap','doubletap','longtap','singletap','pressmove','twofingerpressmove','touchmove','touchend','touchcancel']);
const dispatch = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { detail }));
const getDistance = pointers => {
  if (pointers.size !== 2) return null;
  const [p1, p2] = [...pointers.values()];
  return Math.hypot(p1.clientX - p2.clientX, p1.clientY - p2.clientY);
}

// -------------------------------------------------------------------------
class Gest {
  #raf; #pendingEvent; 
  #preventTap = false;
  #pointers = new Map();
  #listening = false;
  #timers = { tap: null, single: null, long: null, swipe: null };

  /**
   * @param {Element|string} el
   * @param {Object} option
   * @param {boolean} [option.preventDefault=false] - If true, preventDefault() on pointermove and set touch-action: none
   */
  constructor(el, option = {}) {
    this.element = typeof el === 'string' ? document.querySelector(el) : el;
    this.options = Object.assign({ preventDefault: false }, option);

    // this.state = { previousX: null, previousY: null, pinchStartLen: null, zoom: 1, isDoubleTap: false,}
    this.preV = { x: null, y: null };
    this.pinchStartLen = null;
    this.zoom = 1;
    this.isDoubleTap = false;
    this.delta = null; this.last = null; this.now = null;
    this.x1 = this.x2 = this.y1 = this.y2 = null;
    this.sx2 = this.sy2 = null;
    this.preTapPosition = { x: null, y: null };

    if (this.options.preventDefault) {
      this.element.style.touchAction = 'none';
    }

    const _origAdd = this.element.addEventListener.bind(this.element);
    this.element.addEventListener = (type, listener, options) => {
      if (GEST_EVENTS.has(type) && !this.#listening) {
        this._ensurePointerListeners();
      }
      return _origAdd(type, listener, options);
    };
  }

  #cancelTimer(timer){
    if ( !timer ) for ( t in this.#timers ) this.#timers[t] = clearTimeout(this.#timers[t]);
    else this.#timers[timer] = clearTimeout(this.#timers[timer]);
  }

  // --------------------------- Internal utils ----------------------------
  _updatePointer(e) { const p = this.#pointers.get(e.pointerId); if (p) { p.x = e.pageX; p.y = e.pageY; } }
  _removePointer(e) { this.#pointers.delete(e.pointerId); }
  _primary() { // first pointer entry
    const it = this.#pointers.entries().next(); return it.done ? null : { id: it.value[0], pos: it.value[1] };
  }
  _second() { let i = 0; for (const [id, pos] of this.#pointers) { if (i === 1) return { id, pos }; i++; } return null; }

  // --------------------------- Event handlers ----------------------------
  _ensurePointerListeners() {
    if (this.#listening) return;
    this.#listening = true;
    this._cancelAllHandler = () => this.cancelAll();
    this.element.addEventListener('pointerdown', this._onPointerDown, PASSIVE_TRUE);
    this.element.addEventListener('pointermove', this._onPointerMove, (this.options.preventDefault ? PASSIVE_FALSE : PASSIVE_TRUE));
    this.element.addEventListener('pointerup', this._onPointerUp, PASSIVE_TRUE);
    this.element.addEventListener('pointercancel', this._onPointerCancel, PASSIVE_TRUE);
    window.addEventListener('scroll', this._cancelAllHandler);
  }

  _onPointerDown = e => {
    this.element.setPointerCapture?.(e.pointerId);
    this.#pointers.set(e.pointerId, { x: e.pageX, y: e.pageY });

    this.now = Date.now();
    const primary = this._primary();
    if (primary && primary.id === evt.pointerId) {
      this.x1 = evt.pageX; 
      this.y1 = evt.pageY;
      this.delta = this.now - (this.last || this.now);
      dispatch(this.element, 'touchstart', { originalEvent: evt });

      if (this.preTapPosition.x !== null) {
        this.isDoubleTap = (this.delta > 0 && this.delta <= 250 && Math.abs(this.preTapPosition.x - this.x1) < 30 && Math.abs(this.preTapPosition.y - this.y1) < 30);
        if (this.isDoubleTap) this.#cancelTimer('single');
      }
      this.preTapPosition.x = this.x1; 
      this.preTapPosition.y = this.y1; 
      this.last = this.now;

      // schedule long tap
      this.#preventTap = false;
      this.#timers.long = setTimeout(() => { dispatch(this.element, 'longtap', { originalEvent: evt }); this.#preventTap = true; }, 750);
    }


    if (this.#pointers.size > 1) {
      const second = this._second();
      if (second) {
        const v = { x: second.pos.x - primary.pos.x, y: second.pos.y - primary.pos.y };
        this.preV.x = v.x; this.preV.y = v.y;
        this.pinchStartLen = getLen(this.preV);
        dispatch(this.element, 'multipointstart', { originalEvent: evt });
      }
    }
  }

  _onPointerMove = event => {
    if (this.options.preventDefault) event.preventDefault();
    this._updatePointer(event);
    const primary = this._primary(); 
    if (!primary) return;

    if ( this.#raf ) return;
    this.#pendingEvent = event;
    this.#raf = requestAnimationFrame(() => {
      const e = this.#pendingEvent; this.#pendingEvent = null; this.#raf = null;
      const len = this.#pointers.size;
      const currentX = primary.pos.x;
      const currentY = primary.pos.y;
      this.isDoubleTap = false;

      if (len > 1) {
        const second = this._second();
        const v = { x: second.pos.x - currentX, y: second.pos.y - currentY };

        if (this.preV.x !== null) {
          if (this.pinchStartLen > 0) {
            e.zoom = getLen(v) / this.pinchStartLen;
            dispatch(this.element, 'pinch', { originalEvent: e, zoom: e.zoom });
          }
        }
        this.preV.x = v.x; 
        this.preV.y = v.y;

        if (this.x2 !== null && this.sx2 !== null) {
          e.deltaX = (currentX - this.x2 + second.pos.x - this.sx2) / 2;
          e.deltaY = (currentY - this.y2 + second.pos.y - this.sy2) / 2;
        } else { e.deltaX = 0; e.deltaY = 0; }
        dispatch(this.element, 'twofingerpressmove', { originalEvent: e, deltaX: e.deltaX, deltaY: e.deltaY });


        this.sx2 = second.pos.x; this.sy2 = second.pos.y;
      } else {
        if (this.x2 !== null) {
          e.deltaX = currentX - this.x2; e.deltaY = currentY - this.y2;
          const movedX = Math.abs(this.x1 - this.x2), 
                movedY = Math.abs(this.y1 - this.y2);
          if (movedX > 10 || movedY > 10) this.#preventTap = true;
        } else { e.deltaX = 0; e.deltaY = 0; }
        dispatch(this.element, 'pressmove', { originalEvent: e, deltaX: e.deltaX, deltaY: e.deltaY });

      }

      dispatch(this.element, 'touchmove', { originalEvent: e, deltaX: e.deltaX || 0, deltaY: e.deltaY || 0 });
      this.#cancelTimer('long');
      this.x2 = currentX; 
      this.y2 = currentY;
    });
  }

  _onPointerUp = (evt) => {
    this.#pointers.delete(evt.pointerId);
    if (this.#raf) { 
      cancelAnimationFrame(this.#raf); 
      this.#raf = null; 
      this.#pendingEvent = null; 
    }
    this.#cancelTimer('long');
    const len = this.#pointers.size;
    if (len < 2) { 
      dispatch(this.element, 'multipointend', { originalEvent: evt }); 
      this.sx2 = this.sy2 = null; 
    }

    this.now = Date.now();
    let isSwipe = false;

    if ((this.x2 !== null && Math.abs(this.x1 - this.x2) > 30) || (this.y2 !== null && Math.abs(this.y1 - this.y2) > 30)) {
      const direction = this._swipeDirection(this.x1, this.x2, this.y1, this.y2);
      this.#timers.swipe = setTimeout(() => dispatch(this.element, 'swipe', { originalEvent: evt, direction }), 0);
      isSwipe = true;
    }

    if (!isSwipe) {
      if (!this.#preventTap) {
        this.#timers.tap = setTimeout(() => dispatch(this.element, 'tap', { originalEvent: evt }), 0);
      }
      if (this.isDoubleTap) {
        dispatch(this.element, 'doubletap', { originalEvent: evt });
        this.isDoubleTap = false;
        this.#cancelTimer('single');
      } else {
        this.#timers.single = setTimeout(() => dispatch(this.element, 'singletap', { originalEvent: evt }), 250);
      }
    }

    dispatch(this.element, 'touchend', { originalEvent: evt });
    this.preV.x = this.preV.y = 0; this.x1 = this.x2 = this.y1 = this.y2 = null;
  }

  _onPointerCancel = (evt) => { 
    this.#pointers.delete(evt.pointerId); 
    this.#cancelTimer(); 
    dispatch(this.element, 'touchcancel', { originalEvent: evt }); 
  }

  // --------------------------- Public API --------------------------------
  cancelAll() {
    if (this.#raf) { 
      cancelAnimationFrame(this.#raf); 
      this.#raf = null; 
      this.#pendingEvent = null; 
    }
    this.#cancelTimer(); 
    this.#preventTap = false; 
    this.preV.x = this.preV.y = 0;
  }

  destroy() {
    this.cancelAll();
    if (!this.#listening) return;
    window.removeEventListener('scroll', this._cancelAllHandler);
    this.element.removeEventListener('pointerdown', this._onPointerDown, PASSIVE_TRUE);
    this.element.removeEventListener('pointermove', this._onPointerMove, (this.options.preventDefault ? PASSIVE_FALSE : PASSIVE_TRUE));
    this.element.removeEventListener('pointerup', this._onPointerUp, PASSIVE_TRUE);
    this.element.removeEventListener('pointercancel', this._onPointerCancel, PASSIVE_TRUE);
    this.#listening = false;
  }
}
