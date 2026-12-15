'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { build, classify, simulate, csv } = require('../assets/prices.js');
const observations = require('../data/mandu-bigmac/mandu_observations.json');
const burgers = require('../data/mandu-bigmac/bigmac_jul2026.json');
const fx = require('../data/mandu-bigmac/fx_20261016.json');

const snapshot = mode => build(observations, burgers, fx, mode);
const codes = rows => rows.map(row => row.iso);
const byISO = (rows, iso) => {
  const result = rows.find(row => row.iso === iso);
  assert.ok(result, 'Missing ' + iso);
  return result;
};
const close = (value, expected) =>
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) < 1e-8,
    'Expected ' + expected + ', got ' + value);

test('The survey retains all 45 observations, including unavailable markets', () => {
  const { countries } = snapshot('regular');
  assert.equal(countries.length, 36);
  assert.equal(new Set(codes(countries)).size, 36);
  assert.equal(observations.length, 45);
  assert.deepEqual(countries.flatMap(c => c.rows.map(r => r.id)).sort(),
    observations.map(r => r.id).sort());
  for (const c of countries) {
    assert.ok(c.rows.length && c.rows.every(r => r.country_iso3 === c.iso));
    assert.equal(c.name, c.rows[0].country_ko);
    assert.match(c.name, /[가-힣]/);
    assert.equal(c.available, c.rows.some(r => r.available &&
      r.verification_status === 'USER_CSV_PRIMARY' && r.source_confidence === 'A'));
  }
  assert.deepEqual(codes(countries.filter(c => !c.available)).sort(),
    ['ARE', 'ARG', 'AUS', 'CHE', 'HUN', 'IDN', 'PHL', 'POL', 'THA']);
});

test('Stock and source labels distinguish stale, sold-out and unconfirmed listings', () => {
  const labels = iso => observations.filter(o => o.country_iso3 === iso)
    .map(o => classify(o).status);
  assert.match(labels('ARG')[0], /과거.*품절/);
  for (const iso of ['THA', 'CHE']) assert.match(labels(iso)[0], /품절/);
  assert.match(labels('AUS')[0], /보조|재확인/);
  assert.match(labels('PHL')[0], /미확인/);
});

test('Regular single-pack prices include tax for Japan and exclude conditional discounts in Spain', () => {
  const { ranked, paired, base } = snapshot('regular');
  assert.deepEqual(codes(ranked), ['ESP', 'FRA', 'NZL', 'SGP', 'USA', 'IRL', 'JPN', 'KOR']);
  assert.deepEqual(codes(paired).sort(), ['JPN', 'KOR', 'NZL', 'SGP', 'USA']);
  assert.equal(base.iso, 'KOR');
  assert.equal(base.price, 11480);
  assert.equal(byISO(ranked, 'ESP').price, 4.49);
  assert.equal(byISO(ranked, 'SGP').price, 9.90);
  const japan = byISO(ranked, 'JPN');
  assert.equal(japan.price, 537.84);
  close(japan.index, 118.48309467703513);
  close(byISO(ranked, 'ESP').index, 256.4998056402439);
});

test('Observed prices switch the Korean denominator too and allow the Hong Kong promotion', () => {
  const { ranked, paired, base } = snapshot('observed');
  assert.deepEqual(codes(ranked), ['ESP', 'FRA', 'NZL', 'HKG', 'USA', 'SGP', 'IRL', 'JPN', 'KOR']);
  assert.deepEqual(codes(paired).sort(), ['HKG', 'JPN', 'KOR', 'NZL', 'SGP', 'USA']);
  assert.equal(base.price, 11020);
  assert.equal(byISO(ranked, 'HKG').price, 32.8);
  assert.equal(byISO(ranked, 'SGP').price, 7.25);
  close(byISO(ranked, 'SGP').index, 143.86944479991226);
  close(byISO(ranked, 'HKG').index, 189.4474029859285);
});

for (const mode of ['regular', 'observed']) {
  test(mode + ' calculations use primary, available records and unrounded cross rates', () => {
    const { ranked, reference, paired, base } = snapshot(mode);
    const koreanPack = mode === 'regular' ? 11480 : 11020;
    close(base.index, 100);
    close(base.bigIndex, 100);
    close(base.gap, 0);
    assert.match(byISO(reference, 'CAN').obs.product, /Chicken Bulgogi/);
    assert.equal(byISO(ranked, 'USA').price, 8.99);
    for (const row of [...ranked, ...reference, ...paired]) {
      assert.ok(!['AUS', 'ARG', 'CHE', 'THA', 'POL', 'VNM'].includes(row.iso), row.iso);
      assert.equal(row.obs.available, true);
      assert.equal(row.obs.verification_status, 'USER_CSV_PRIMARY');
      const rate = fx.eur_base.KRW / fx.eur_base[row.obs.currency];
      const unit = row.price * 100 / row.obs.grams;
      close(row.unit, unit);
      close(row.krw, unit * rate);
      close(row.index, unit * rate * 10.5 / koreanPack * 100);
      const burger = burgers.find(item => item.iso_a3 === row.iso);
      close(row.implied, koreanPack / 10.5 / unit);
      close(row.wonSignal, (100 / row.index - 1) * 100);
      if (burger) {
        close(row.bigImplied, 5700 / burger.local_price);
        close(row.bigIndex, burger.local_price * rate / 5700 * 100);
        close(row.gap, row.index - row.bigIndex);
        close(row.gramsPerBurger, burger.local_price * row.obs.grams / row.price);
        close(row.relativePremium, (row.index / row.bigIndex - 1) * 100);
        close(row.bigWonSignal, (100 / row.bigIndex - 1) * 100);
      } else {
        assert.equal(row.bigIndex, null);
        assert.equal(row.gap, null);
        assert.equal(row.gramsPerBurger, null);
        assert.equal(row.relativePremium, null);
        assert.equal(row.bigWonSignal, null);
      }
    }
  });
}

test('Relative prices and parity rates measure different quantities from index-point gaps', () => {
  const regular = snapshot('regular'), observed = snapshot('observed');
  const metrics = r => [r.gramsPerBurger, r.relativePremium, r.wonSignal, r.bigWonSignal, r.gap]
    .map(value => Number(value.toFixed(1)));
  assert.deepEqual(metrics(regular.base), [521.3, 0, 0, 0, 0]);
  assert.deepEqual(metrics(observed.base), [543.1, 0, 0, 0, 0]);
  assert.deepEqual(metrics(byISO(regular.paired, 'JPN')), [325.4, 60.2, -15.6, 35.2, 44.5]);
  assert.deepEqual(metrics(byISO(observed.paired, 'JPN')), [325.4, 66.9, -19, 35.2, 49.5]);
  assert.deepEqual(metrics(byISO(regular.paired, 'SGP')), [376.3, 38.6, -47, -26.5, 52.5]);
  assert.deepEqual(metrics(byISO(observed.paired, 'SGP')), [513.8, 5.7, -30.5, -26.5, 7.8]);
});

test('Simulated FX changes both indices proportionally and leaves relative prices and source rows intact', () => {
  const { ranked } = snapshot('regular');
  const before = structuredClone(ranked);
  const fields = ['index','bigIndex','gap','krw','bigKrw','rate'];
  for (const row of ranked.filter(r => r.iso !== 'KOR')) {
    for (const factor of [0.9, 1, 1.1]) {
      const scenario = simulate(row, factor);
      assert.deepEqual(Object.keys(scenario).sort(), [...fields].sort());
      for (const key of fields) {
        if (row[key] === null) assert.equal(scenario[key], null);
        else close(scenario[key], row[key] * factor);
      }
      if (row.burger) {
        close(scenario.index - scenario.bigIndex, scenario.gap);
        close((scenario.index / scenario.bigIndex - 1) * 100, row.relativePremium);
        close(100 * scenario.bigKrw / scenario.krw, row.gramsPerBurger);
      }
    }
  }
  for (const invalid of [0, -1, NaN, Infinity, null, '1']) {
    assert.throws(() => simulate(ranked[0], invalid), RangeError);
  }
  assert.deepEqual(ranked, before);
});

test('Filtering follows stock, evidence and pairing even when the input changes', () => {
  const rows = structuredClone(observations).reverse();
  rows.find(row => row.country_iso3 === 'JPN').available = false;
  rows.find(row => row.country_iso3 === 'NZL').verification_status = 'USER_CSV_SECONDARY';
  const macs = burgers.filter(b => b.iso_a3 !== 'USA');
  const { ranked, paired } = build(rows, macs, fx, 'regular');
  assert.deepEqual(codes(ranked), ['ESP', 'FRA', 'SGP', 'USA', 'IRL', 'KOR']);
  assert.deepEqual(codes(paired).sort(), ['KOR', 'SGP']);
  assert.equal(byISO(ranked, 'USA').gap, null);
});

test('CSV exports the selected sample, source IDs and price basis with escaped fields', () => {
  for (const mode of ['regular', 'observed']) {
    const { ranked } = snapshot(mode);
    const copy = structuredClone(ranked);
    copy[0].obs.merchant = 'Shop, "West"';
    const output = csv(copy, mode, fx.date);
    assert.ok(output.startsWith('\uFEFF'));
    assert.ok(output.includes('"Shop, ""West"""'));
    const [header, ...records] = output.trim().split(/\r?\n/);
    assert.equal(header.split('","').length, 28);
    assert.match(header, /"관측 ID","빅맥 한 개 값에 해당하는 만두\(g\)"/);
    assert.equal(records.length, ranked.length);
    records.forEach((line, i) => {
      const row = ranked[i];
      for (const value of [row.iso, row.obs.id, row.price, fx.date,
        mode === 'regular' ? '단품 정가' : '조사일 표시가']) {
        assert.ok(line.includes('"' + value + '"'), value);
      }
      const trailing = [row.obs.id, row.gramsPerBurger, row.relativePremium, row.implied,
        row.bigImplied, row.wonSignal, row.bigWonSignal].map(v => '"' + (v ?? '') + '"').join(',');
      assert.ok(line.endsWith(trailing));
    });
    assert.doesNotMatch(output, /undefined|NaN|Infinity|"null"/);
  }
});

test('Switching modes leaves raw records and earlier results untouched', () => {
  const inputs = structuredClone([observations, burgers, fx]);
  const before = structuredClone(inputs);
  const regular = build(...inputs, 'regular');
  const saved = structuredClone(regular);
  build(...inputs, 'observed');
  assert.deepEqual(inputs, before);
  assert.deepEqual(regular, saved);
  assert.deepEqual(build(...inputs, 'regular'), saved);
});
