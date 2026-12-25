/** @typedef {'score'|'lcp'|'cls'|'tbt'|'requests'|'bytes'} MetricKey */
/** @typedef {Record<MetricKey, number> & {time: string}} Run */
/** @typedef {Record<string, Record<string, {baseline: Run[], updated: Run[]}>>} AuditData */

const route = /** @type {HTMLSelectElement} */ (document.querySelector('#route'));
const profile = /** @type {HTMLSelectElement} */ (document.querySelector('#profile'));
const capture = document.querySelector('#capture');
const body = /** @type {HTMLTableSectionElement} */ (document.querySelector('#results'));

/** @type {Array<[MetricKey, string, number, string]>} */
const metrics = [
  ['score', 'Lighthouse score', 0, ''],
  ['lcp', 'LCP', 2, ' s'],
  ['cls', 'CLS', 3, ''],
  ['tbt', 'Total blocking time', 0, ' ms'],
  ['requests', 'Requests', 0, ''],
  ['bytes', 'Transferred', 0, ' B'],
];

/** @param {Run[]} runs @param {MetricKey} key */
function median(runs, key) {
  return runs.map(run => run[key]).sort((a, b) => a - b)[1];
}

/** @param {AuditData} data */
function render(data) {
  const { baseline, updated } = data[route.value][profile.value];
  const date = updated[2].time.slice(0, 10);
  capture.textContent = 'Baseline 2b8279f · Updated ' + date + ' UTC · ' +
    (profile.value === 'mobile' ? '412 × 823, 150 ms RTT, 4× CPU slowdown' : '1350 × 940, 40 ms RTT, 1× CPU');
  body.replaceChildren();
  for (const [key, label, digits, unit] of metrics) {
    const format = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const before = median(baseline, key);
    const after = median(updated, key);
    const diff = Number((after - before).toFixed(digits));
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    row.insertCell().textContent = format.format(before) + unit;
    row.insertCell().textContent = format.format(after) + unit;
    const change = row.insertCell();
    change.textContent = diff ? (diff > 0 ? '+' : '−') + format.format(Math.abs(diff)) + unit : '—';
    if (diff) change.dataset.trend = (key === 'score' ? diff > 0 : diff < 0) ? 'better' : 'worse';
  }
  const row = body.insertRow();
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = 'INP';
  row.append(heading);
  const message = row.insertCell();
  message.colSpan = 3;
  message.textContent = 'Requires interaction data';
}

try {
  const response = await fetch('/performance-audits.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(String(response.status));
  const data = await response.json();
  render(data);
  for (const select of [route, profile]) select.addEventListener('change', () => render(data));
} catch {
  capture.textContent = 'Measurements could not be loaded. Reload to retry.';
}
