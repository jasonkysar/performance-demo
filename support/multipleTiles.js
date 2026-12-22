const COLORS = ['C5E5E8', 'FFF09C', 'FFDAB9', 'ACEFAC', 'E6E6FA', 'FFB6C1', 'F0E68C', 'D8BFD8']
const colorRandom = () => COLORS[Math.floor(Math.random() * COLORS.length)];
const nthColor = n => COLORS[ n % COLORS.length ];
const aSingleTile = (id, n) => {
  return `<div class="product-tile" data-product-id="${id}"><img loading="lazy" onload="monitor.push('lazy loading image')" src="/placeholder/660/875/c:${color(n)}/t:Rec ${n+1}" alt="a thing number ${n+1}"/></div>`
};

export const getTiles = (num, start = 0) => {
  start = parseInt(start)
  let tiles = [];
  for (let i = 0; i < num; i++) {
    tiles.push( tileMaker(1 + i + start) );
  }
  return tiles;
}

const PARTS = {
  badges: [null, null, 'New', 'Online Only'],
  price: {
    lower: '9',
    upper: '299'
  },
  image: ['C5E5E8', 'FFF09C', 'FFDAB9', 'ACEFAC', 'E6E6FA', 'FFB6C1', 'F0E68C', 'D8BFD8'],
  rating: { lower: 2, upper: 5 },
  reviews: { lower: 0, upper: 50},
  fulfillments: [['In Store Only'], ['Pickup', 'Delivery'], ['Pickup', 'Delivery', 'Shipping'], ['Shipping']]
}

const between = (lower, upper, places = 0) => {
  if ( places ) {
    return (Math.random() * (upper - lower) + lower).toFixed(places);
  }
  const minCeiled = Math.ceil(lower);
  return Math.floor(Math.random() * (Math.floor(upper) - minCeiled + 1) + minCeiled); 
}

const rnd = (p, places = 0) => {
  if ( PARTS[p].upper ) {
     return between(PARTS[p].lower, PARTS[p].upper, places);
  } else {
    return PARTS[p][Math.floor(Math.random() * PARTS[p].length)]
  }
}

export const tileMaker = (n) => {
  let badgeClass;
  let image = nthColor(n);
  let rating = rnd('rating', 1);
  let price = rnd('price');
  let reviews = parseInt(rating) <= 2.5 ? rnd('reviews') : 0;
  let fulfillments = rnd('fulfillments');
  let inStoreOnly = fulfillments.includes('In Store Only');
  let badge = rnd('badges');
  if ( badge ) badgeClass = 'Badge ' + badge.toLowerCase().replaceAll(' ', '-');
  rating = rating <= 1 ? 0 : rating; 
  return `<div class="ProductTile">
      <picture>
        <source srcset="/placeholder/600/600/c:${image}/t:Product-${n}" media="(min-width: 768px)">
        <img src="/placeholder/400/400/c:${image}/t:Product-${n}" alt="product ${n}" loading="lazy" onload="monitor.push({ text: 'Lazy loading product image', size: '40kb', group: 'images'})">
      </picture>
      ${badge ? `<div class="Badge-List"><span class="${badgeClass}">${badge}</span></div>` : ''}
      ${rating ? `
      <a class="Rating" aria-label="See ${reviews} reviews" href="#reviews" style="--star-rating: ${rating};">
        <span role="presentation" class="stars"><span class="active"></span></span>
        <span role="presentation">${rating} (${reviews})</span>` 
        : ''}
      <a href="#" class="stretched" aria-label="Product ${n}, ${rating ? `${rating} out of 5 stars,` : ''} In stock">
        <h3>The Product Name</h3>
      </a>
      <div class="Pricing">
        <div class="fancy price">
          <span>$${price}</span><sub>.</sub><sup>99</sup>
        </div>
      </div>
      <div class="Badge-List">
        ${fulfillments.map( f => `<span class="Badge fulfillment">${f}</span>` ).join(" ")}
      </div>
      ${inStoreOnly ? '' : `<button class="btn sm progress btn-atc">Add to Cart</button>`}
      <button class="btn ghost sm icon-only add-to-wishlist" aria-label="Add to Wishlist" role="switch" aria-checked="false">
        <svg class="icon"><use xlink:href="#heart-icon"></use></svg>
      </button>
    </div>`
}