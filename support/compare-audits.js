// Run from the repository root with a directory of three Lighthouse reports per route/profile.
import { isDeepStrictEqual } from 'node:util';

const inputDir = process.argv[2];
if (!inputDir) throw new Error('Usage: bun support/compare-audits.js <report directory>');

const results = {};
const settings = ['formFactor', 'throttlingMethod', 'throttling', 'screenEmulation', 'disableStorageReset'];

/** @param {object} report */
function sample(report) {
  const audits = report.audits;
  const total = audits['resource-summary'].details.items.find(item => item.resourceType === 'total');
  const values = {
    score: report.categories.performance.score * 100,
    lcp: audits['largest-contentful-paint'].numericValue / 1000,
    cls: audits['cumulative-layout-shift'].numericValue,
    tbt: audits['total-blocking-time'].numericValue,
    requests: total.requestCount,
    bytes: total.transferSize,
  };
  if (report.runtimeError || report.categories.performance.score == null ||
      !Object.values(values).every(Number.isFinite)) throw new Error('Incomplete Lighthouse report');
  return { time: report.fetchTime, ...values };
}

for (const [route, path] of Object.entries({ home: '/', plp: '/plp', pdp: '/pdp' })) {
  results[route] = {};
  for (const profile of ['mobile', 'desktop']) {
    const baseline = [];
    const updated = [];
    for (let run = 1; run <= 3; run++) {
      const name = route + '-' + profile + '-' + run + '.json';
      const compressed = await Bun.file('baseline/evidence/' + name + '.gz').bytes();
      const before = JSON.parse(new TextDecoder().decode(Bun.gunzipSync(compressed)));
      const after = await Bun.file(inputDir + '/' + name).json();
      if (after.finalDisplayedUrl !== 'http://localhost:3000' + path ||
          after.lighthouseVersion !== before.lighthouseVersion ||
          settings.some(key => !isDeepStrictEqual(after.configSettings[key], before.configSettings[key]))) {
        throw new Error(name + ' does not match the baseline URL, Lighthouse version or profile');
      }
      baseline.push(sample(before));
      updated.push(sample(after));
    }
    if (new Set(updated.map(run => run.time)).size !== 3) throw new Error('Expected three independent runs');
    results[route][profile] = { baseline, updated };
  }
}
await Bun.write('public/performance-audits.json', JSON.stringify(results, null, 2) + '\n');
