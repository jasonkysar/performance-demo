monitor.push({text: 'once-in-view.js loaded', group: 'scripts' });

let observer, observed = [];
// const decentMargin = '50%' // Math.round(window.innerHeight/8) + 'px';
const options = { root: null, rootMargin: `0px 0px`, threshold: [0, .01, .25, .5, .75, 1] };
// const DISTANCE = { loose: .01, tight: .4, exact: 0, edge: 0 }; 

const entriesHandler = entry => {
  if (entry.isIntersecting || entry.intersectionRatio > 0) {
    let index = observed.findIndex(o => (o.helper || o.el) === entry.target );
    if ( index === -1 ) return;
    let oo = observed[index];
    if ( entry.intersectionRatio >= oo.threshold ) {
      observed.splice(index, 1);
      oo.callback(oo.el);
      observer.unobserve(oo.el);
      if ( oo.helper ){
        observer.unobserve(oo.helper );
        oo.helper.remove();
      }
      
      if ( observed.length === 0 ) {
        observer = observer.disconnect();
      }
    }
  }
};

const appendIntersectionHelper = (el, distance)=> {
  const {top, height} = el.getBoundingClientRect();
  const y = Math.round((window.scrollY + top) + (height * distance));
  const helper = document.createElement('div');
  helper.className = 'intersection-helper';
  helper.style.setProperty('--distance', y + 'px');
  document.body.append(helper);
  return helper;
}

const percent = (percent = .01) => {
  percent = parseFloat(percent);
  return isNaN(percent) ? .01 : ( Math.abs(percent) > 1 ? percent / 100 : percent)
}

const onceInView = (el, threshold) => {
  el = el instanceof Element ? el : ( typeof el == 'string' ? document.querySelector(el) : (el.length ? el[0] : null) );
  if ( !el || !(el instanceof Element) || observed.find(o => o.el === el) ) return false;
  observer = observer || new IntersectionObserver(entries => entries.forEach(entriesHandler), options);
  return new Promise( (resolve, reject) => {
    const pct = percent(threshold);
    const helper = pct < 0 ? appendIntersectionHelper(el, pct) : null;
    observed.push({ el: el, threshold: pct, callback: resolve, helper: helper });
    observer.observe(el);
    if (helper) observer.observe(helper);
  });
};

export default onceInView;