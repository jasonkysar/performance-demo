function create(){

}

function init(element, opts){
  let indicators = typeof element === 'string' ? document.querySelector(element) : element;
  let selected = 0
  let start = 0
  let end = 5
  let dots = indicators.querySelectorAll(':scope .dot');
  let total = dots.length
  let outerWidth, innerWidth;

  function update(arg){
    let percent, translation,
        index = Number(arg) ? Number(arg) : arg; 
    if ( !Number.isInteger(index) ) {
      if ( index === 'next' ) index = index = selected + 1;
      else if ( index === 'prev' ) index = selected - 1;
      else if ( index === 'refresh' ) {
        index = selected || 0;
        outerWidth = indicators.clientWidth;
        innerWidth = indicators.clientWidth
      }
    }
    // front part handling
    if ( index >= total) index = 0;
    else if ( index < 0 ) index = total - 1;
    dots[start].classList.remove('is-first', 'is-mini', 'is-small');
    dots[start + 1]?.classList.remove('is-mini', 'is-small');
    start = index <= 4 ? 0 : index - 4;
    dots[start].classList.add('is-first');
    if ( index === 3 ) {
      dots[start].classList.add('is-small');
    } else if ( index > 3 ) {
      dots[start].classList.add('is-mini');
      dots[start + 1]?.classList.add('is-small');
    }

    // tail part handling
    if ( dots[end] ) {
      dots[end].classList.remove('is-last', 'is-mini', 'is-small');
    }
    dots[end - 1] && dots[end - 1].classList.remove('is-mini', 'is-small');
    end = Math.min(index <= 2 ? 5 : index + 3, total - 1);
    dots[end].classList.add('is-last');
    if ( total > 5 && index < total - 3 ) {
      dots[end].classList.add('is-mini');
      dots[end - 1]?.classList.add('is-small');
    } else if ( index < total - 2 ) {
      dots[end].classList.add('is-small')
    }

    // Adjust position
    dots[selected].classList.remove('is-selected');
    selected = index;
    percent = selected/total;
    outerWidth = outerWidth || indicators.clientWidth;
    innerWidth = innerWidth || innerWidth;
    translation = - 1 * percent * innerWidth + outerWidth/2;
    indicators.style.transform = `translateX(${translation}px)`
    dots[selected].classList.add('is-selected');
  }

  update('refresh');
  indicators.classList.add('is-ready');
  if ( opts.click ) {
    indicators.addEventListener('click', e => {
      let indicator = e.target;
      if ( !e.target.matches('button') ) return false;
      opts.click(indicator, dots[selected]);
      if ( indicator.dataset.index ) update(indicator.dataset.index);
    });
  }

  return { el: indicators, update: update };
}

export default { init }