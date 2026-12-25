monitor.push({text: 'recs-loader.js loaded', group: 'scripts' });

let onceInView;

const CHUNK_SIZE = { mobile: 3, desktop: 5 };
function chunks(arr, size, chunked = []) {
  for (let i = 0; i < arr.length; i += size) chunked.push(arr.slice(i, i + size));
  return chunked;
}

export const initRecsWatcher = async recs => {
  let recContainers = recs ? (recs instanceof Element ? [recs] : recs) : document.querySelectorAll('[data-recs-strategy-id]');
  if ( !recContainers.length ) return;
  onceInView = await import('../../js/once-in-view.js');
  recContainers.forEach(rc => {
    monitor.push('Adding Recs to Intersection Observer');
    createPlaceHolders(rc, 6);
    onceInView.default(rc, -200).then(loadRecommendations);
  });
};

const loadRecommendations = async recContainer => {
  let loader = await import('../../js/load.js');
  const styles = document.getElementById('product-styles') ? Promise.resolve() :
    loader.default.loadStyleSheet('/css/keystone/product.css' + new URL(import.meta.url).search);
  monitor.push('Fetching recs html');
  const tileRequest = getRecsFromEngine(recContainer.dataset.recsStrategyId)
    .then(products => getTileHTML(products.map(product => product.id)));
  const [tiles] = await Promise.all([tileRequest, styles]);
  recContainer.innerHTML = tiles.map(pt => `<div class="carousel-item">${pt}</div>`).join('');
  recContainer.classList.add('is-loaded');
}


export async function pageRecsWatcher(recContainers){
  recContainers = recContainers instanceof Element ? [recContainers] : recContainers;
  recContainers = recContainers || document.querySelectorAll('[data-recs-strategy-id]');
  if ( !recContainers.length ) return
  const [onceInView, loader] = await Promise.all([
    import('../../js/once-in-view.js'), 
    import('../../js/load.js')
  ]);

  recContainers.forEach(rc => {
    createPlaceHolders(rc, 6);
    monitor.push('Adding Recs to Intersection Observer');
    onceInView.default(rc, -200).then(loadRecommendations);
  });
}



async function recsContainerInViewHandler(el){
  monitor.push('Recs intersecting. Fetching html');
    // might prefetch this
  loadRecommendations(el);
  monitor.push({text: 'Recs Loaded', group: 'partials' });;
}

async function getRecsFromEngine(recId){
  const response = await fetch('/simulatedRecsEngine?delay=300&count=10');
  !response.ok && console.warn(response.status)
  return response.ok ? await response.json() : Promise.reject();
}

async function getTileHTML(productIds){
  const response = await fetch(`/multipleTiles?delay=500&num=${productIds.length}&ids=${productIds.join(',')}`);
  if ( response.ok ) {
    const tileData = await response.json();
    if ( tileData.error ) console.warn(tileData.error);
    else {
      return tileData
    }
  }
  return [];
}

function createPlaceHolders(container, products){
  const n = typeof products === 'number' ? products : products.length;
  let placeholders = [];
  for (let i = 0; i < n; i++) {
    placeholders.push(`<div class="carousel-item"><div class="rec-placeholder" data-product-id=""></div></div>`)
  }
  container.innerHTML = placeholders.join("")
}

// get sequentially
export async function loadAllRecommendations(){
  let recContainers = Array.from(document.querySelectorAll('div[data-recs-strategy-id]'))
  if ( !recContainers.length ) return;
  
  recContainers = Array.from(document.querySelectorAll('div[data-recs-strategy-id]'))
    .sort( (a,b) =>{
      const pA = a.dataset.priority ? 100 - +a.dataset.priority : 0;
      const pB = b.dataset.priority ? 100 - +b.dataset.priority : 0;
      return pB - pA || (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    });
  
  for (let i = 0; i < recContainers.length; i++) {
    await loadRecommendations(recContainers[i]);
  }
}

// export async function loadRecommendations(rc){
//   let styles = loader.default.loadStyleSheet('../../css/plp.css');
//   const products = await getRecsFromEngine(rc.dataset.recStrategyId);
//   const tiles = await getTileHTML(products.map( p => p.id ));
  
//   styles.then( () => {
//     container.innerHTML = productTiles.map( pt => `<div class="carousel-item">${pt}</div>` ).join("")
//   });
//   rc.classList.add('is-loaded');
// }