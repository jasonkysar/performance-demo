window.ah.overlays = window.ah.overlays || new Map();

let overlayContainer;

function initRemoteOverlayTrigger({ trigger, overlay, url, type = 'click' }){
  let triggerEl = typeof trigger === 'string' ? document.querySelector(trigger) : trigger;
  triggerEl.addEventListener(type, remoteOverlayTriggerHandler);
}

function elementFromHTML(htmlString, parent, position = 'beforeend', runScripts ) {
  const template = document.createElement('template');
  template.innerHTML = htmlString.trim();
  let el = template.content.firstElementChild;
  if ( el ) {
    if ( parent ) {
      parent.insertAdjacentElement(position, el);
      if ( runScripts ) {
        el.querySelectorAll(':scope script').forEach( original => {
          const script = document.createElement('script');
          [...original.attributes].forEach( attr => script.setAttribute(attr.nodeName, attr.nodeValue) );
          script.appendChild(document.createTextNode(original.innerHTML));
          parent.replaceChild(script, original);
        });
      }
    } 
  }
  return el || null;
}

function getOverlayContainer(){
  if ( !overlayContainer ) {
    overlayContainer = document.getElementById('overlay-container') || elementFromHTML(`<div id="overlay-container"></div>`, document.body);
  }
  return overlayContainer;
}

function remoteOverlayTriggerHandler(event){
  let trigger = event.target, target = trigger.dataset.target, overlay;
  if ( trigger._overlay ) overlay = trigger._overlay;
  if ( target ) {
    overlay = window.ah.overlays.get(target) || document.querySelector(`#${target}`);
    if ( !overlay ) {
      let overlay = elementFromHTML(
        `<dialog class="Dialog" id="${target}" aria-label="${title}" aria-modal="true">
          <button aria-label="close ${title} dialog" class="btn-close"></button> 
          <div class="dContent"></div>
        </dialog>`
      );
      window.ah.overlays.set(target, overlay);
      getOverlayContainer().appendChild();
    }
  }
  ah.overlay(overlay);
  overlay.load(overlay.load ? overlay.load() : trigger.dataset.url);
  overlay.open();
}