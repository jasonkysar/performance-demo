// TODO: highlight indicators
// TODO: callback onchange
// TODO: event dispatch
// TODO: repeat option

// TODO use a global observer for all conveyors?

// TODO: if only one item visible, then highlight indicator

// TODO: if touch scrolling available, then don't add gesture support


// TODO: Restructure config opts to be callback based

import { setAttributes } from "./_utils.js?v=1780257273388";

function setupObserver(api) {
  let updateTimeout, lastEntries;
  const options = { root: document.body, rootMargin: '0px', threshold: 0.95 };
  
  const callback = entries => {
    clearTimeout(updateTimeout);
    lastEntries = entries
  
    updateTimeout = setTimeout( () => {
      lastEntries.forEach( entry => {
        let el = entry.target;
        if ( entry.isIntersecting ) {
          el.classList.add('is-visible');
          el.removeAttribute('aria-hidden');
        } else {
          el.classList.remove('is-visible');
          el.setAttribute('aria-hidden', 'true');
        }
      });

      api.intersecting = api.el.querySelectorAll(':scope .is-visible');
      const first = api.intersecting[0];
      const last = api.intersecting[api.intersecting.length - 1];
      
      if ( api.repeats ) return;
      if (first?.dataset.conveyorIndex == 0 ) {
        api.el.classList.add('at-start');
        api.el.querySelectorAll(':scope [data-to="prev"]').forEach( btn => {
          btn.setAttribute('disabled', 'true');
        });
      } else {
        api.el.classList.remove('at-start');
        api.el.querySelectorAll(':scope [data-to="prev"][disabled]').forEach( btn => {
          btn.removeAttribute('disabled');
        });
      }
      if ( last?.dataset.conveyorIndex == api.totalSlides - 1 ) {
        api.el.classList.add('at-end');
        api.el.querySelectorAll(':scope [data-to="next"]').forEach( btn => {
          btn.setAttribute('disabled', 'true');
        });
      } else {
        api.el.classList.remove('at-end');
        api.el.querySelectorAll(':scope [data-to="next"][disabled]').forEach( btn => {
          btn.removeAttribute('disabled');
        });
      }
    }, 300);
  }
  
  api._observer = new IntersectionObserver(callback, options);
  api.slides.forEach(slide => api._observer.observe(slide));
}

function setupButtons(api){
  api.el.querySelectorAll(':scope [data-to]').forEach( button => {
    let labelText = Number(button.dataset.to) > -1 ? Number(button.dataset.to) + 1 : button.dataset.to
    setAttributes(button, {
      'aria-label': `Go to slide ${labelText}`,
      'aria-controls': `${api.id}_belt`,
      'tabindex': 1
    });
  });
}

function setupSlides(api){
  api.slides.forEach((slide, i) => {
    slide.dataset.conveyorIndex = i;
    setAttributes(slide, {
      'aria-label': `Slide ${i + 1} of ${api.totalSlides}`,
      'role': 'tabpanel',
      'aria-roledescription': 'slide',
      'aria-hidden': 'true'
    });
  });
}

// TODO: this is a lot of noise when skipping around with a reader
function setupIndicators(api){
  let indicatorType = api.el.dataset.pagination || api.el.dataset.indicators,
      indicatorsWrapper, indicatorsEl;
  
  if ( !indicatorType || indicatorType == 'none') return;
  if (indicatorType === "dots") {
    let indicatorsEl = document.createElement('div');
    indicatorsEl.className = 'indicators';
    for (let i = 0; i < api.slides.length; i++) {
      const indicator = document.createElement('button');
      indicator.dataset.to = i;
      indicator.tabindex = 1;
      setAttributes(indicator, { 
        'aria-label': `Go to slide ${i + 1}`, 
        'aria-controls': `${api.id}_belt`, 
        'tabindex': 1 
      });
      indicatorsEl.appendChild(indicator);
    }
    indicatorsWrapper = api.el.querySelector(':scope .conveyor-indicators');
    if ( !indicatorsWrapper ) {
      indicatorsWrapper = document.createElement('div');
      indicatorsWrapper.className = 'conveyor-indicators';
      api.el.appendChild(indicatorsWrapper);
    }
    indicatorsWrapper.appendChild(indicatorsEl);
  } else if ( indicatorType === 'bar' ) {
    // TODO: This behavior
  }    
}

function update(conveyorEl = this.el) {
  destroy(conveyorEl);
  init(conveyorEl);
}

function destroy(conveyorEl = this.el) {
  let api = conveyorEl._conveyor,
      indicators = api.el.querySelector(':scope .conveyor-indicators');
  api.slides.forEach(slide => api._observer.unobserve(slide));
  api.el.removeEventListener('click', api.scrollTo);
  if ( indicators ) indicators.replaceChildren();
}
  
function createScrollToListener(api) {
  return event => {
    let to = typeof event === 'object' ? event.target.dataset.to : event, scrollToElement;
    if ( !to ) return;
    if ( Number(to) ) {
      scrollToElement = api.slides[to|0];
    } else {
      const firstIndex = api.intersecting[0]?.dataset.conveyorIndex | 0;
      const lastIndex = api.intersecting[api.intersecting.length - 1]?.dataset.conveyorIndex | 0;
      const scrollAmount = Math.round((lastIndex - firstIndex) / 2) || 1;
      if ( to === 'next' ) {
        if (lastIndex === api.totalSlides - 1) {
          if ( api.repeats ) {
            scrollToElement = api.slides[0];
          } else {
            return;
          }
        } else {
          scrollToElement = api.slides[lastIndex + scrollAmount] || api.slides[api.totalSlides - 1];
        }   
      } else {
        if (firstIndex === 0) {
          if ( api.repeats ) {
            scrollToElement = api.slides[api.totalSlides - 1];
          } else {
            return;
          }
        } else {
          scrollToElement = api.slides[firstIndex - scrollAmount] || api.slides[0];
        }
      }
    } 
    scrollToElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };
}


function init(elements) {
  if (elements) {
    elements = typeof elements === 'string' ? document.querySelectorAll(elements) : ( elements.splice ? elements : [elements] );
  } else {
    elements = document.querySelectorAll('.conveyor:not(.is-ready)');
  }
  for (let i = 0; i < elements.length; i++ ) {
    let el = elements[i];
    if (el.classList.contains('is-ready')) destroy(el);
    create(el);
  }

  function create(conveyorEl) {
    let belt = conveyorEl.querySelector(':scope > .conveyor-belt');
    let api = { 
      el: conveyorEl,
      belt: belt,
      intersecting: [], 
      slides: Array.from(belt.children), 
      totalSlides: belt.children.length,
      repeats: conveyorEl.dataset.repeats === 'true',
      id: conveyorEl.id || `conveyor_${Math.floor(Math.random() * 10000)}`,
      update: update,
      destroy: destroy
    };
    conveyorEl._conveyor = api;
    conveyorEl.id = api.id;   
    belt.id = belt.id || `${api.id}_belt`;
    setupSlides(api);
    setupIndicators(api);
    setupButtons(api);
    setupObserver(api);
    setAttributes(conveyorEl, {'role': 'region', 'aria-roledescription': 'carousel' });
    setAttributes(belt, {'role': 'presentation', 'aria-atomic': 'true', 'aria-live': 'polite' });
    api.scrollTo = createScrollToListener(api);
    if ( conveyorEl.querySelectorAll(':scope [data-to]') ) {
      conveyorEl.addEventListener('click', api.scrollTo);
    }
    conveyorEl.classList.add('is-ready');
  }
}

export default { init }
