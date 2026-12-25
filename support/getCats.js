let navigationCats;
const CATEGORIES_JSON = new URL("./json/categories.json", import.meta.url);

async function loadNavigationCats() {
  if (!navigationCats) {
    navigationCats = await Bun.file(CATEGORIES_JSON).json();
  }
}

function jsonHierarchy(out, catId, device, pi = null ){
  let { id, p, name, sub, m, d } = navigationCats[catId];
  let include = device ? ( ( device.startsWith('m') && m ) || ( device.startsWith('d') && d ) ? true : false ) : true;
  if ( !include ) return out;
  let co = { id, name, sub: [], p: pi }
  let index = out.push(co) - 1;

  if ( sub && sub.length ) {
    for (let i = 0; i < sub.length; i++) {
      const subcat = sub[i];
      jsonHierarchy(out, sub[i], device, index);
    }
  }
  return out;
}

export function getHierarchy(catId, device){
  let output = [];
  
  function traverser(catId, device, parent){
    const cat = navigationCats[catId];
    if ( !cat ) return [];
    const include = device ? ( ( device.startsWith('m') && cat.m ) || ( device.startsWith('d') && cat.d ) ? true : false ) : true;
    if ( include ) {
      const outCat = { id: cat.id, nm: cat.n };
      const idx = output.push(outCat) - 1;
      if ( parent ) parent.sub.push(idx);
      if ( cat.sub && cat.sub.length) {
        outCat.sub = [];
        for (let i = 0; i < cat.sub.length; i++) {
          traverser(cat.sub[i], device, outCat);
        }
      }
    }
  }
  traverser(catId, device, null);
  return output;
}

export async function json(id, device){
  await loadNavigationCats();
  return getHierarchy(id || 0, device);
}

function getCategoryHTML(catIndex, device){
  let cat = navigationCats[catIndex];
  if ( device ) {
    if ( device === 'desktop' && !cat.d) return '';
    else if ( device === 'mobile' && !cat.m ) return '';
  }
  if ( device === 'desktop' && cat.l === 3 ) {
    return `<a href="/plp?category=${encodeURIComponent(cat.id)}&amp;nav=top_nav">${cat.n}</a>`;
  } else {
    return `<div cat-id="${cat.id}" class="nav-item lvl-${cat.l}">
        <a href="/plp?category=${encodeURIComponent(cat.id)}&amp;nav=top_nav">${cat.n}</a>
        ${cat.sub ? `
          <div class="list-level-${cat.l + 1}">
            ${ cat.sub.map( sc => getCategoryHTML(sc, device) ).join("\n") }
          </div>` : ''}
      </div>`;
  }
}

export async function html(catIndex, device) {
  await loadNavigationCats();
  if (catIndex === 'root') {
    const out = navigationCats['root'].sub.reduce( (acc, l1) => {
      acc[l1] = navigationCats[l1].sub.map( sc => getCategoryHTML(sc, device)).join("")
      return acc;
    }, {});
    return out
  } else {
    return navigationCats[catIndex]?.sub?.map(id => getCategoryHTML(id, device)).join("") || "";
  }
}
