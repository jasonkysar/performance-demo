// gest.js

const PASSIVE_TRUE = { passive: true }, PASSIVE_FALSE = { passive: false };

// --- Small helpers -------------------------------------------------------
const getLen = v => Math.hypot(v.x, v.y);
const swipeDirection = (x1, x2, y1, y2) => Math.abs(x1 - x2) >= Math.abs(y1 - y2) ? ( x1 - x2 > 0 ? 'Left' : 'Right' ) : (y1 - y2 > 0 ? 'Up' : 'Down');
const noop = function(){};

class HandlerAdmin {
  constructor(el){ 
    this.handlers = []; 
    this.el = el; 
  }
  add(handler){ this.handlers.push(handler); }
  del(handler){
    if (!handler) { this.handlers = []; return; }
    for (let i = this.handlers.length - 1; i >= 0; i--) {
      if (this.handlers[i] === handler) this.handlers.splice(i, 1);
    }
  }
  dispatch(){ for (let i = 0; i < this.handlers.length; i++){ const h = this.handlers[i]; if (typeof h === 'function') h.apply(this.el, arguments); } }
}
const wrapFunc = (el, handler) => { const admin = new HandlerAdmin(el); if (handler) admin.add(handler); return admin; };

// -------------------------------------------------------------------------
class Gest {
  /**
   * @param {Element|string} el
   * @param {Object} option
   * @param {boolean} [option.preventDefault=false] - If true, preventDefault() on pointermove and set touch-action: none
   */
  constructor(el, option = {}){
    this.element = typeof el === 'string' ? document.querySelector(el) : el;
    this.options = Object.assign({ preventDefault: false }, option);

    // state
    this.preV = { x: null, y: null };
    this.pinchStartLen = null;
    this.zoom = 1;
    this.isDoubleTap = false;
    this.delta = null; this.last = null; this.now = null;
    this.tapTimeout = null; this.singleTapTimeout = null; this.longTapTimeout = null; this.swipeTimeout = null;
    this.x1 = this.x2 = this.y1 = this.y2 = null; // primary pointer prev/current
    this.sx2 = this.sy2 = null; // second pointer prev/current
    this.preTapPosition = { x: null, y: null };
    this._preventTap = false;
    this._raf = null; this._pendingEvt = null;
    this._pointers = new Map(); // pointerId -> {x,y}

    this.touchStart = wrapFunc(this.element, this.options.touchStart || noop);
    this.multipointStart = wrapFunc(this.element, this.options.multipointStart || noop);
    this.multipointEnd = wrapFunc(this.element, this.options.multipointEnd || noop);
    this.pinch = wrapFunc(this.element, this.options.pinch || noop);
    this.swipe = wrapFunc(this.element, this.options.swipe || noop);
    this.tap = wrapFunc(this.element, this.options.tap || noop);
    this.doubleTap = wrapFunc(this.element, this.options.doubleTap || noop);
    this.longTap = wrapFunc(this.element, this.options.longTap || noop);
    this.singleTap = wrapFunc(this.element, this.options.singleTap || noop);
    this.pressMove = wrapFunc(this.element, this.options.pressMove || noop);
    this.twoFingerPressMove = wrapFunc(this.element, this.options.twoFingerPressMove || noop);
    this.touchMove = wrapFunc(this.element, this.options.touchMove || noop);
    this.touchEnd = wrapFunc(this.element, this.options.touchEnd || noop);
    this.touchCancel = wrapFunc(this.element, this.options.touchCancel || noop);

    // behavior flags
    if (this.options.preventDefault) {
      try { this.element.style.touchAction = 'none'; } catch {}
    }

    // bind handlers
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerCancel = this._onPointerCancel.bind(this);
    this._cancelAllHandler = this.cancelAll.bind(this);

    // listeners (move must be non-passive if we might call preventDefault)
    this.element.addEventListener('pointerdown', this._onPointerDown, PASSIVE_TRUE);
    this.element.addEventListener('pointermove', this._onPointerMove, PASSIVE_FALSE);
    this.element.addEventListener('pointerup', this._onPointerUp, PASSIVE_TRUE);
    this.element.addEventListener('pointercancel', this._onPointerCancel, PASSIVE_TRUE);
    window.addEventListener('scroll', this._cancelAllHandler);
  }

  // --------------------------- Internal utils ----------------------------
  _clearTapTimers(){
    clearTimeout(this.tapTimeout); 
    clearTimeout(this.singleTapTimeout); 
    clearTimeout(this.longTapTimeout); 
    clearTimeout(this.swipeTimeout);
    this.tapTimeout = this.singleTapTimeout = this.longTapTimeout = this.swipeTimeout = null;
  }
  _cancelLongTap(){ if (this.longTapTimeout){ clearTimeout(this.longTapTimeout); this.longTapTimeout = null; } }
  _cancelSingleTap(){ if (this.singleTapTimeout){ clearTimeout(this.singleTapTimeout); this.singleTapTimeout = null; } }

  _setPointer(e){ this._pointers.set(e.pointerId, { x: e.pageX, y: e.pageY }); }
  _updatePointer(e){ const p = this._pointers.get(e.pointerId); if (p){ p.x = e.pageX; p.y = e.pageY; } }
  _removePointer(e){ this._pointers.delete(e.pointerId); }
  _primary(){ // first pointer entry
    const it = this._pointers.entries().next(); return it.done ? null : { id: it.value[0], pos: it.value[1] };
  }
  _second(){ let i=0; for (const [id,pos] of this._pointers){ if (i===1) return { id, pos }; i++; } return null; }

  // --------------------------- Event handlers ----------------------------
  _onPointerDown(evt){
    this.element.setPointerCapture?.(evt.pointerId);
    this._setPointer(evt);

    this.now = Date.now();
    const primary = this._primary();
    if (primary && primary.id === evt.pointerId){
      this.x1 = evt.pageX; this.y1 = evt.pageY;
      this.delta = this.now - (this.last || this.now);
      this.touchStart.dispatch(evt, this.element);

      if (this.preTapPosition.x !== null){
        this.isDoubleTap = (this.delta > 0 && this.delta <= 250 && Math.abs(this.preTapPosition.x - this.x1) < 30 && Math.abs(this.preTapPosition.y - this.y1) < 30);
        if (this.isDoubleTap) this._cancelSingleTap();
      }
      this.preTapPosition.x = this.x1; this.preTapPosition.y = this.y1; this.last = this.now;

      // schedule long tap
      this._preventTap = false;
      this.longTapTimeout = setTimeout(() => { this.longTap.dispatch(evt, this.element); this._preventTap = true; }, 750);
    }

    if (this._pointers.size > 1){
      const second = this._second();
      if (second){
        const v = { x: second.pos.x - primary.pos.x, y: second.pos.y - primary.pos.y };
        this.preV.x = v.x; this.preV.y = v.y;
        this.pinchStartLen = getLen(this.preV);
        this.multipointStart.dispatch(evt, this.element);
      }
    }
  }

  _onPointerMove(evt){
    if (this.options.preventDefault) evt.preventDefault();
    this._updatePointer(evt);
    const primary = this._primary(); if (!primary) return;

    // throttle heavy work to rAF
    if (this._raf) return;
    this._pendingEvt = evt;
    this._raf = requestAnimationFrame(() => {
      const e = this._pendingEvt; this._pendingEvt = null; this._raf = null;
      const len = this._pointers.size;
      const currentX = primary.pos.x, currentY = primary.pos.y;
      this.isDoubleTap = false;

      if (len > 1){
        const second = this._second();
        const v = { x: second.pos.x - currentX, y: second.pos.y - currentY };

        if (this.preV.x !== null){
          if (this.pinchStartLen > 0){ e.zoom = getLen(v) / this.pinchStartLen; this.pinch.dispatch(e, this.element); }
        }
        this.preV.x = v.x; this.preV.y = v.y;

        if (this.x2 !== null && this.sx2 !== null){
          e.deltaX = (currentX - this.x2 + second.pos.x - this.sx2) / 2;
          e.deltaY = (currentY - this.y2 + second.pos.y - this.sy2) / 2;
        } else { e.deltaX = 0; e.deltaY = 0; }
        this.twoFingerPressMove.dispatch(e, this.element);

        this.sx2 = second.pos.x; this.sy2 = second.pos.y;
      } else {
        if (this.x2 !== null){
          e.deltaX = currentX - this.x2; e.deltaY = currentY - this.y2;
          const movedX = Math.abs(this.x1 - this.x2), movedY = Math.abs(this.y1 - this.y2);
          if (movedX > 10 || movedY > 10) this._preventTap = true;
        } else { e.deltaX = 0; e.deltaY = 0; }
        this.pressMove.dispatch(e, this.element);
      }

      this.touchMove.dispatch(e, this.element);
      this._cancelLongTap();
      this.x2 = currentX; this.y2 = currentY;
    });
  }

  _onPointerUp(evt){
    this._removePointer(evt);
    if (this._raf){ cancelAnimationFrame(this._raf); this._raf = null; this._pendingEvt = null; }
    this._cancelLongTap();

    const len = this._pointers.size;
    if (len < 2){ this.multipointEnd.dispatch(evt, this.element); this.sx2 = this.sy2 = null; }

    this.now = Date.now();
    const duration = this.now - (this.last || this.now);
    let isSwipe = false;

    if (this.x2 !== null && Math.abs(this.x1 - this.x2) > 30 || this.y2 !== null && Math.abs(this.y1 - this.y2) > 30){
      const direction = this._swipeDirection(this.x1, this.x2, this.y1, this.y2);
      this.swipeTimeout = setTimeout(() => this.swipe.dispatch(Object.assign({ direction }, evt), this.element), 0);
      isSwipe = true;
    }

    if (!isSwipe){
      if (!this._preventTap){
        this.tapTimeout = setTimeout(() => this.tap.dispatch(evt, this.element), 0);
      }
      if (this.isDoubleTap){
        this.doubleTap.dispatch(evt, this.element);
        this.isDoubleTap = false;
        this._cancelSingleTap();
      } else {
        this.singleTapTimeout = setTimeout(() => this.singleTap.dispatch(evt, this.element), 250);
      }
    }

    this.touchEnd.dispatch(evt, this.element);
    this.preV.x = this.preV.y = 0; this.x1 = this.x2 = this.y1 = this.y2 = null;
  }

  _onPointerCancel(evt){ this._removePointer(evt); this._clearTapTimers(); this.touchCancel.dispatch(evt, this.element); }

  // --------------------------- Public API --------------------------------
  cancelAll(){
    if (this._raf){ cancelAnimationFrame(this._raf); this._raf = null; this._pendingEvt = null; }
    this._clearTapTimers(); this._preventTap = false; this.preV.x = this.preV.y = 0;
  }

  destroy(){
    this.cancelAll();
    window.removeEventListener('scroll', this._cancelAllHandler);
    this.element.removeEventListener('pointerdown', this._onPointerDown, PASSIVE_TRUE);
    this.element.removeEventListener('pointermove', this._onPointerMove, PASSIVE_FALSE);
    this.element.removeEventListener('pointerup', this._onPointerUp, PASSIVE_TRUE);
    this.element.removeEventListener('pointercancel', this._onPointerCancel, PASSIVE_TRUE);
  }
}
