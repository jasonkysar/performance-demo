import { animationFrame, getElementsFromThing } from "./_utils.js?v=1780257273388";

function initGalleryZoom(gallery){
  gallery._gallery = gallery._gallery || {};
}

function initGallerySpin(gallery){
  gallery._gallery = gallery._gallery || {};
}

function initGalleryVideo(gallery){
  gallery._gallery = gallery._gallery || {};
}

function imageLoaded(image, source){
  return new Promise( resolve => {
    image.addEventListener('load', resolve, { once: true });
    image.src = source;
  });
  }

function new_init(arg){
  const elements = getElementsFromThing(arg);
  for (let i = 0; i < elements.length; i++) {
    const gallery = elements[i];
    if ( gallery.querySelector(`:scope ${ZOOM_SELECTOR}`) ) initGalleryZoom(gallery);
    if ( gallery.querySelector(`:scope ${SPIN_SELECTOR}`) ) initGallerySpin(gallery);
    if ( gallery.querySelector(`:scope ${VIDEO_SELECTOR}`) ) initGalleryVideo(gallery);
  }
}

const ZOOM_DETAIL = '.gImage';
const ZOOM_EXPECTED_W = 1200;
const ZOOM_EXPECTED_H = 1200;
const ZOOM_EXPECTED_R = ZOOM_EXPECTED_W/ZOOM_EXPECTED_H;

async function initialClickHandler(event){
  let galleryItem = event.target.closest(ZOOM_DETAIL);
  if ( !galleryItem ) return;
  if ( galleryItem.matches(ZOOM_DETAIL) ? detail : detail.closest(ZOOM_DETAIL));
}

function zoomBox(clickEvent){
  let detail = clickEvent.target;
  detail = detail && (detail.matches(ZOOM_DETAIL) ? detail : detail.closest(ZOOM_DETAIL));
  if ( !detail ) return;
  
  async function init(){
    const imageUrl = detail.dataset.zoom;

    detail.zoombox = {
      original: detail.querySelector(':scope > img'),
      zoom: new Image(),
      loaded: null,
      isOver: false,
      levels: 3,
      level: 1
    };

    detail.zoombox.loaded = detail.zoombox.loaded || imageLoaded(detail.zoombox.zoom, imageUrl)
    detail.style.backgroundImage = `url(${detail.zoombox.original.src})`;
    detail.style.backgroundImage = `url('${imageUrl}')`;
    detail.zoombox.boxWidth = detail.clientWidth
    detail.zoombox.boxHeight = detail.clientHeight
    detail.zoombox.width = ZOOM_EXPECTED_W
    detail.zoombox.height = ZOOM_EXPECTED_H
    detail.zoombox.ratio = ZOOM_EXPECTED_R
    detail.classList.add('loading');
    await detail.zoombox.loaded;
    detail.zoombox.original.style.visibility = 'hidden';
    await animationFrame();
    detail.zoombox.width = detail.zoombox.zoom.naturalWidth
    detail.zoombox.height = detail.zoombox.zoom.naturalHeight
    detail.zoombox.ratio = detail.zoombox.height / detail.zoombox.width
    detail.classList.remove('loading');
    mouseMoveHandler(clickEvent);
    detail.addEventListener('mousemove', mouseMoveHandler);
    detail.addEventListener('mouseleave', mouseLeaveHandler);
  }
  
  function mouseMoveHandler(e){
    let level = (detail.zoombox.level / (detail.zoombox.levels - 1)),
        x = e.offsetX,
        y = e.offsetY,
        xPercent = x / ( (detail.zoombox.boxWidth * detail.zoombox.ratio) ) * 100 + '%',
        yPercent = y / ( (detail.zoombox.boxHeight * detail.zoombox.ratio) ) * 100 + '%';
    detail.zoombox.isOver = true;
    detail.style.backgroundPosition = xPercent + ' ' + yPercent
    detail.style.backgroundSize = detail.zoombox.level === 0 ? '100%' : detail.zoombox.width * level + 'px'
  }
  
  function mouseLeaveHandler(){
    detail.zoombox.isOver = false;
    setTimeout(()=>{
      if ( detail.zoombox.isOver == false ) {
        detail.zoombox.level = 0
        detail.style.backgroundPosition = 'center'
        detail.style.backgroundSize = '100%';
        detail.removeEventListener('mousemove', mouseMoveHandler);
        detail.removeEventListener('mouseleave', mouseLeaveHandler);
      }
    }, 300);
  }

  if ( !detail.zoombox ) {
    init();
  } else {
    detail.zoombox.level = detail.zoombox.level < detail.zoombox.levels - 1 ? detail.zoombox.level + 1 : 0;
    detail.style.transformOrigin = `${clickEvent.x}, ${clickEvent.y}`;
    detail.addEventListener('mousemove', mouseMoveHandler);
    detail.addEventListener('mouseleave', mouseLeaveHandler);
    mouseMoveHandler(clickEvent, detail);
  }
}

function init (elements){
  if (elements) {
    elements = typeof elements === 'string' ? document.querySelectorAll(elements) : ( elements.splice ? elements : [elements] );
  } else {
    elements = document.querySelectorAll('.Gallery:not(.is-ready)');
  }
  for (let i = 0; i < elements.length; i++ ) {
    let el = elements[i];
    el.addEventListener('click', zoomBox);
  }
}

export default { init }
