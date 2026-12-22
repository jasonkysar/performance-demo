window.ah.ready(()=>{
  handlePageRecs();
  getUserInfo();
  handleProductLists()
});

window.requestIdleCallback(() => {
  initHeaderNavigation();
  getSchema();
});

window.ah = window.ah || {};

async function loadRecommendations(){
  const recsCarousel = document.querySelector('.ajax-carousel');
  monitor.push('Adding Recs to Intersection Observer');
  const { onceInView } = import('../../js/once-in-view.js');
  onceInView(recsCarousel, -200).then(async () => {
    monitor.push({text: 'Recs Intersecting. Fetching html' });
    const response = await fetch('/recommendations?delay=800');
    const html = await response.text();
    recsCarousel.innerHTML = html;
    recsCarousel.classList.add('is-loaded');
    monitor.push({text: 'Recs Intersecting. Fetching html', group: 'partials' });
  })
}

async function handlePageRecs(){
  const recContainers =  document.querySelectorAll('[data-recs-strategy-id]');
  if ( !recContainers.length ) return
  const recsLoader = await import('./recs-loader.js');
  recsLoader.initRecsWatcher(recContainers);
}

async function getUserInfo(){
  const { createDataRepository } = await import('./data-repo.js');
  const userStore = createDataRepository('local');
  let user = userStore.get('ah-user', true);
  let expiry = userStore.getExpiry('ah-user') || 0;
  if ( !user || expiry < Date.now() ) {
    userStore.setRemote(`/user${user?.userId ? `?id=${user.userId}` : ''}`, 'ah-user' ).then(renderUserData);
  }
  if ( user ) renderUserData(user);
}

function renderUserData(data = {}, oldData){
  const userElements = document.querySelectorAll('[data-ui^="user."]');
  userElements.forEach( el => {
    const prop = el.dataset.ui.split('.')[1];
    const value = data[prop] || '';
    if ( oldData && oldData[prop] != value ) {
      if ( el.dataset.uiHideEmpty ) {
        if ( !value ) el.setAttribute('hidden', 'true');
        else el.removeAttribute('hidden');
      }
      el.innerText = data[prop] || '';
    }
  });
}

function navItemOpener(navItem){
  navItem.classList.add('show');
  navItem.setAttribute('aria-expanded', 'true');
  navItem._dropdown.removeAttribute('hidden');
  navItem.__opened = true
}

function navItemCloser(navItem){
  navItem.classList.remove('show');
  navItem.setAttribute('aria-expanded', 'false');
  navItem._dropdown.setAttribute('hidden', true);
  navItem.__opened = false
}

async function loadNavigation(){
  monitor.push('fetching navigation categories');
  const response = await fetch('/navigation/root?type=html&device=desktop');
  const categories = await response.json();
  for (const cat in categories) {
    let dd = document.getElementById(`${cat}-dropdown`);
    if ( dd && categories[cat] ) dd.innerHTML = categories[cat]
  }
  monitor.push({text: 'navigation categories injected', group: 'partials'});
}

async function initHeaderNavigation(){
  const { hoverIntent } = await import('./hover-intent.js');
  const { createDataRepository } = await import('./data-repo.js');
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach( navItem => {
    const dropdown = navItem.querySelector(':scope > .nav-dropdown');
    navItem._dropdown = dropdown;
    hoverIntent(navItem, navItemOpener, navItemCloser);
  });
  loadNavigation();
  initOverlayTriggers();
}

function getSchema(){
  fetch('/getSchema?for=homepage').then( response => {
    response.json().then( tags => {
      document.head.insertAdjacentHTML('beforeend', tags.map( t => `<script type="application/ld+json">${t}</script>`).join('') );
      monitor.push({text: 'Schema.json loaded', group: 'partials'});
    });
  });
} 

async function initOverlayTriggers(){
  let dialogComponent = await import('../../js/keystone/_dialog.js');
  console.log(dialogComponent)
  ah.keystone.dialog = dialogComponent.default
  ah.keystone.dialog.addGlobalClickListener();
}

async function handleProductLists(){
  const grid = document.querySelector('.ProductGrid');
  if ( !grid ) return;
  grid.addEventListener('mousedown', tilePreClickHandler);
  // grid.addEventListener('click', tileClickHandler);
  await initGridLazyLoading(grid);
}

async function initGridLazyLoading(grid){
  const allTiles = grid.getElementsByClassName('ProductTile');
  const onceInView = await import('../../js/once-in-view.js');
  const loader = await import('../../js/load.js');
  
  const perPage = 60;
  const perLoad = 12;
  let loaded = 0;

  const placeholderTiles = grid.getElementsByClassName('placeholder');
  loaded = allTiles.length - placeholderTiles.length;

  async function loadMoreTiles(){
    const response = await fetch(`/multipleTiles?delay=500&num=${perLoad}&start=${loaded}`);
    if ( response.ok ) {
      const tileData = await response.json();
      if ( tileData.error ) {
        console.warn(tileData.error);
      } else {
        replaceTiles(tileData);
      }
    }
    return [];
  }

  function replaceTiles(tiles){
    for (let i = 0; i < tiles.length; i++) {
      const newTile = tiles[i];
      placeholderTiles[0].outerHTML = newTile;
    }
    monitor.push({text: 'fetching more tiles', group: 'partials' });
    watchTile();
  }

  function watchTile(){
    loaded = allTiles.length - placeholderTiles.length;
    if ( loaded != perPage) {
      monitor.push({text: 'pre-fetching next tiles', group: 'partials' });
      loader.default.preload(`/multipleTiles?delay=500&num=${perLoad}&start=${loaded}`, { crossOrigin: true, type: "application/json" }, 'fetch');
      onceInView.default(allTiles[loaded - 1] ).then(loadMoreTiles);
    }
  }
  watchTile();
}

function tilePreClickHandler(event){
  const productTile = event.target.closest('.ProductTile');
  if ( !productTile ) return;
  const rating = event.target.closest('.Rating');
  const anchor = rating ? productTile.querySelector(':scope a') : event.target.closest('a');
  if ( anchor ) {
    const searchParams = new URLSearchParams(anchor.search);
    searchParams.set('nav', 'tile');
    anchor.search = searchParams.toString();
    if ( rating ) {
      window.location.href = anchor.href + '#reviews-section';
    }
  } else {
    if ( event.target.closest('.btn-atc') ) { 
      console.log('adding to cart');
    } else if ( event.target.closest('.add-to-wishlist') ) {
      console.log('adding to wishlist');
    } 
  }
}

function loadPDPIcons(){
  if ( !document.location.pathname.startsWith('pdp') ) return
  window.requestIdleCallback(() => {
    let loadStart = performance.now();
    ah.loadSVG('/images/product-icons.svg').then( () => {
      loadEnd = performance.now() - loadStart;
      monitor.push({ text: 'Loaded product icons SVG', timestamp: loadStart, total: loadEnd, group: 'images' });
    });
  });
}

monitor.push({text: 'main.js loaded', group: 'scripts' });
