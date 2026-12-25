function getContrastingColor(hexColor) {
  const cleanHex = hexColor.replace('#', '');
  
  const fullHex = cleanHex.length === 3 
    ? cleanHex.split('').map(char => char + char).join('')
    : cleanHex;

  const r = parseInt(fullHex.substring(0, 2), 16);
  const g = parseInt(fullHex.substring(2, 4), 16);
  const b = parseInt(fullHex.substring(4, 6), 16);

  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;

  return yiq >= 128 ? '#000000' : '#ffffff';
}

const PLACEHOLDER_PATH = './public/images/placeholder';
const RE_NUMBERS = /^\d+$/;
function getPlaceholderProps(path){
  const ph = path.split('/').reduce( (acc, p) => {
    if ( RE_NUMBERS.test(p) ) {
      if ( !acc.width ) acc.width = p;
      else if ( !acc.height ) acc.height = p;
    } else {
      if ( p.startsWith('c:') ) acc.color = '#' + p.replace('c:','').replace('#', '');
      else if ( p.startsWith('t:') ) acc.text = decodeURIComponent( p.replace('t:', '') );
    }
    return acc;
  }, {});
  ph.height = ph.height || ph.width;
  ph.color = ph.color || '#cccccc';
  ph.text = ph.text || `${ph.width}×${ph.height}`
  ph.textColor = getContrastingColor(ph.color);
  // Leave room for both the label and the edges of a thumbnail.
  ph.fontSize = Math.max(1, Math.floor(Math.min(
    48,
    Math.min(ph.width, ph.height) * 0.22,
    ph.width * 0.8 / Array.from(ph.text).length,
  )));
  ph.path = `${PLACEHOLDER_PATH}/scaled-${ph.width}-${ph.height}-${ph.color}-${ph.text.replaceAll(/\s+/g, '_')}.svg`;
  return ph;
}

export async function getOrCreatePlaceholder(path) {
  let ph = getPlaceholderProps(path)
  let file = Bun.file(ph.path);
  if (await file.exists()) {
    return file;
  } else {
    const svg = 
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ph.width}" height="${ph.height}" viewBox="0 0 ${ph.width} ${ph.height}">
      <rect width="100%" height="100%" fill="${ph.color}"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Roboto, sans-serif" font-size="${ph.fontSize}" font-weight="medium" fill="${ph.textColor}">${ph.text}</text>
    </svg>`;
    await Bun.write(ph.path, svg);
    file = Bun.file(ph.path);
    return file;
  }
}