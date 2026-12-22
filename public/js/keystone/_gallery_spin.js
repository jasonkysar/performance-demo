import { animationFrame, getElementFromThing } from "./_utils";

  const DEFAULT_OPTIONS = {
    width: 625,
    height: 625,
    frameCount: 16,
    framesReverse: false,
    startAtZero: false,
    autoplay: false
  }

  const HORIZONTAL = 1;
  const GESTURE_DELTA = 30;
  const AUTOPLAY_SPEED = 1500/16;
  
  function create(el, opts) {
    let spin = {};
    spin.el = getElementFromThing(el);
    
    if ( spin.el ) {
      const dataset = el.dataset;
      spin.opts = Object.assign({}, DEFAULT_OPTIONS, dataset, opts);
      spin.frameImages = [];
      spin.canvas = null;
      spin.context = null;

      canvas = spin.el.querySelector(':scope .Spin-Canvas');
      if ( canvas ) canvas.remove();
      spin.canvas = document.createElement("canvas");
      spin.canvas.width = spin.opts.width;
      spin.canvas.height = spin.opts.height;
      spin.canvas.classList.add('canvas360');
      spin.el.prepend(spin.canvas);
      spin.context = spin.canvas.getContext('2d');
      
      preload(spin, 5).then(()=>{
        spin.el.classList.remove('is-loading')
        spin.classList.add('is-ready')
        spin.canvas.classList.remove('is-loading')
        spin.canvas.classList.add('is-ready')
        spin.opts.ready && spin.opts.ready()
        addEventListeners(spin);
        if ( spin.opts.autoPlay ) playThrough(spin, true); 
      });
    } else {
      throw ('Invalid 360 element'); 
      return;
    }
    
    
    

    var frameCount = 0;
    var framesDelta = 0;
    var framesLoaded = 0;
    var currentFrame = 0;
    var animDirection = 0;
    var animatingFrames = false;
    var autoplayTimer = null
    var preloadTimer = null

    var inGesture = false;
    var _originalX = 0;
    var _originalY = 0;

    var direction = HORIZONTAL;

    function onswipe(direction, delta) {
      if ( autoplayTimer ) autoplayTimer = clearTimeout(autoplayTimer)
      framesDelta += Math.ceil(delta / (GESTURE_DELTA / 2));
      animDirection = direction == 'right' ? 1 : 2
      if (!animatingFrames) {
        animatingFrames = true;
        animateFrames();
      }
    }

    function pointerDownHandler(event) {
      event.preventDefault();
      inGesture = true;
      _originalX = (event.touches) ? event.touches[0].pageX : event.pageX;
      _originalY = (event.touches) ? event.touches[0].pageY : event.pageY;

      if (event.touches && event.touches.length != 1) {
        inGesture = false;
      }
    }

    function pointerMoveHandler(event){
      event.preventDefault();
      var delta = 0, vDirection
      var currentX = event.touches ? event.touches[0].pageX : event.pageX;
      var currentY = event.touches ? event.touches[0].pageY : event.pageY;

      if (inGesture) {
        if (direction == HORIZONTAL) {
          delta = Math.abs(currentX - _originalX);
          vDirection = ( (opts.framesReverse && currentX < _originalX ) || (!opts.framesReverse && currentX > _originalX) ) ? 1 : 0;
        } else {
          delta = Math.abs(currentY - _originalY);
          vDirection = currentY > _originalY ? 3 : 2;
        }

        if ( delta >= GESTURE_DELTA ) {
          if (vDirection == 0 ) onswipe('right', delta)
          else if ( vDirection == 1 ) onswipe('left', delta)
          _originalX = (event.touches) ? event.touches[0].pageX : event.pageX;
          _originalY = (event.touches) ? event.touches[0].pageY : event.pageY;
        }
      }
    }
    
    function pointerUpHandler() {
      inGesture = false;
    }

    function keyHandler(e){
      let opts = e.target?._spin?.opts;
      
      if (e.key == 'ArrowRight') {
        onswipe(opts.framesReverse ? 'right' : 'left');
      } else if (e.key == 'ArrowLeft') {
        onswipe(opts.framesReverse ? 'left' : 'right');
      } else if ( e.key == 'Escape' ) {
        //TODO: Stop listening
      }
    }

    async function playThrough(spin, first){
      if ( !first && spin.currentFrame == 1 ) return
      spin.animDirection = 1
      await animateFrames(spin)
      spin.autoplayTimer = setTimeout(() => playThrough(spin), AUTOPLAY_SPEED);
    }

    async function animateFrames(spin) {
      const opts = spin.opts
      spin.currentFrame += spin.animDirection === 1 ? 1 : ( spin.animDirection === 2 ? -1 : 0); 
      spin.currentFrame = spin.currentFrame < 0 ? opts.frameCount - 1 : ( spin.currentFrame > opts.frameCount ? 0 : spin.currentFrame);
      spin.frameCount++;
      drawFrame();
      if (spin.frameCount < spin.framesDelta) {
        await animationFrame();
        animateFrames(spin)
      } else {
        spin.animDirection = 0;
        spin.framesDelta = 0;
        spin.frameCount = 0;
        spin.animatingFrames = false;
      }
    }


    function drawFrame(spin) {
      const opts = spin.opts
      if (spin.currentFrame > (opts.frameCount - 1)) {
        spin.currentFrame = 0;
      } else if (spin.currentFrame < 0) {
        spin.currentFrame = (opts.frameCount - 1);
      }
      if (spin.currentFrame >= 0 && spin.currentFrame < (opts.frameCount - 1)) {
        context.drawImage(spin.frameImages[spin.currentFrame], 0, 0, opts.frameWidth, opts.frameHeight);
      }
    }

    
    
    async function preload(spin, delay) {
      let opts = spin.opts;
      let imageIndex = opts.startAtZero ? 0 : 1;
      let allImagePromises = [];
      spin.el.classList.add('is-loading')
      spin.canvas.classList.add('is-loading')
      opts.progress && opts.progress(0, opts.frameCount);
      for ( i = 0; i < opts.frameCount; i++) {
        let imageSource = opts.framePath.replace(/\{nn\}/gi, ("0" + imageIndex).slice(-2) ).replace(/\{n\}/gi, imageIndex);
        let promise = preloadImage(imageSource, delay * i);
        if ( opts.progress ) promise.then( ()=> opts.progress(imageIndex, opts.frameCount));
        allImagePromises.push(promise);
        imageIndex++;
      }
      return await Promise.allSettled(allImagePromises);
    }

    function preloadImage(url, delay = 10) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = (err) => reject(new Error(`Failed to load image: ${url}`));
        setTimeout(()=> img.src = url, delay)
      });
    }

    const addEventListeners = spinObject => {
      spinObject.state = 'on';
      spinObject.canvas.addEventListener('pointerdown', pointerDownHandler);
      spinObject.canvas.addEventListener('pointermove', pointerMoveHandler);
      document.addEventListener('keydown', keyHandler);
    }

    const removeEventListener = spinObject => {
      spinObject.state = 'off';
      spinObject.canvas.removeEventListener('pointerdown', pointerDownHandler);
      spinObject.canvas.removeEventListener('pointermove', pointerMoveHandler);
      document.removeEventListener('keydown', keyHandler);
    }

    function pause(){ addEventListeners(spinObject) }
    function unpause(){ removeEventListener(spinObject) }
    function destroy(){ 
      removeEventListener(spinObject)
      canvas.remove()
      elem.classList.remove('canvas360-is-ready')
    }
    
    function update(newOpts){
     Object.assign(opts, newOpts)
     canvas.remove()
     removeEventListener(spinObj)
     elem.classList.remove('canvas360-is-ready')
     
     init()
    }

    init()
    return { pause: pause, unpause: unpause, destroy: destroy }
  }

  var hero360 = document.querySelector('.hero360')
  var loader360 = hero360.querySelector('.loader360-bar')
  var c360 = canvas360(hero360, {
    autoPlay: true,
    progress: function(loaded, total){ 
      loader360.style.width = (loaded/total*100).toFixed(1) + '%'
    }
  })


 var map360 = {
  124268976: {
    format: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124268976_web_spin_{nn}.jpg',
    poster: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124268976_web_spin_01.jpg',
    count: 16
  },
  124346054: {
    format: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124346054_web_spin_{nn}.jpg',
    poster: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124346054_web_spin_01.jpg',
    count: 18
  },
  124352687: {
    format: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124352687_web_spin_{nn}.jpg',
    poster: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124352687_web_spin_01.jpg',
    count: 16
  },
  124352769: {
    format: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634991/c/360/124352769-web-spin-17_{nn}.jpg',
    poster: 'https://static.athome.com/image/upload/w_640,f_auto,q_auto/v1680634976/c/360/124352769-web-spin-17_01.jpg',
    count: 16
  }
}; 
  
  
$('input[name="change360"]').on('change', function(e){
  var v = this.value
  var data = map360[v]
  c360.destroy()
  document.querySelector('.hero360 > img').src = data.poster
  c360 = canvas360(hero360, {
    imagePath: data.format,
    frameCount: data.count,
    poster: data.poster,
    autoPlay: true,
    progress: function(loaded, total){ 
      loader360.style.width = (loaded/total*100).toFixed(1) + '%'
    }
  })
})

