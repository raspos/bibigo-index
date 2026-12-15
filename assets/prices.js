/* The original observation file is a record of what was collected. Keep
 * publication decisions here so that the survey remains independently auditable. */
(function (root) {
  'use strict';
  const soldOut = new Set(['attached-9','attached-11','attached-16','attached-38','attached-41','attached-43']);
  function classify(row) {
    const primary = row.verification_status === 'USER_CSV_PRIMARY' && row.source_confidence === 'A';
    const sold = row.available === true && !soldOut.has(row.id);
    const similar = row.grade === 'B' && row.id !== 'attached-18' &&
      !/chicken|치킨|닭고기/i.test(row.product);
    // AEON recorded 498 yen before tax. The same listing quotes 537.84 with tax.
    // Carrefour's second-pack promotion leaves the single pack at EUR 4.49.
    let regular = row.regular_price ?? (row.price_type === 'regular' ? row.listed_price : null);
    if (row.id === 'attached-1') regular = row.observed_price;
    if (row.id === 'attached-31') regular = row.listed_price;
    const observed = row.observed_price ?? row.listed_price;
    let status = '판매처 확인';
    if (row.id === 'attached-43') status = '과거 자료 · 품절';
    else if (soldOut.has(row.id)) status = '품절';
    else if (!sold) status = '재고·판매 미확인';
    else if (!primary) status = '보조 출처 · 재확인 필요';
    return {primary, sold, similar, regular, observed, status};
  }

  function assess(row, fx, mode) {
    const meta = classify(row);
    const price = meta[mode];
    const rate = fx.krw_per_currency[row.currency];
    const reasons = [];
    if (!meta.sold || !meta.primary) reasons.push(meta.status);
    if (!Number.isFinite(price) || price <= 0) reasons.push(mode === 'regular' ? '단품 정가 미확인' : '표시가 미확인');
    if (!Number.isFinite(row.grams) || row.grams <= 0) reasons.push('중량 미확인');
    if (!Number.isFinite(rate) || rate <= 0) reasons.push('공통 환율 없음');
    return {...meta, price, rate, reasons};
  }

  function build(observations, bigmac, fx, mode = 'regular') {
    if (!['regular','observed'].includes(mode)) throw Error('알 수 없는 가격 기준');
    const burgers = new Map(bigmac.map(o => [o.iso_a3, o]));
    const groups = new Map();
    for (const obs of observations) {
      const iso = obs.country_iso3;
      if (!groups.has(iso)) groups.set(iso, {iso, name:obs.country_ko, rows:[], available:false});
      const c = groups.get(iso);
      c.rows.push(obs);
      const m = classify(obs);
      c.available ||= m.sold && m.primary;
    }
    const countries = Array.from(groups.values()).sort((a,b) => a.name.localeCompare(b.name, 'ko'));
    const candidates = [];
    for (const c of countries) {
      for (const obs of c.rows) {
        const a = assess(obs, fx, mode);
        if (a.reasons.length) continue;
        const unit = a.price * 100 / obs.grams;
        const burger = burgers.get(c.iso);
        const validBurger = burger?.currency_code === obs.currency && burger.local_price > 0;
        candidates.push({
          iso:c.iso, name:c.name, price:a.price, unit, krw:unit*a.rate, rate:a.rate,
          obs, similar:a.similar, regular:a.regular, observed:a.observed,
          burger:validBurger ? burger : null, bigKrw:validBurger ? burger.local_price * a.rate : null
        });
      }
    }
    const base = candidates.find(r => r.iso === 'KOR' && r.obs.id === 'attached-0' && r.similar);
    if (!(base?.krw > 0 && base.bigKrw > 0)) throw Error('한국 기준 가격 누락');
    const baseGrams = 100 * base.burger.local_price / base.unit;
    const ranked = [], reference = [];
    for (const r of candidates) {
      r.index = r.krw / base.krw * 100;
      r.bigIndex = r.bigKrw === null ? null : r.bigKrw / base.bigKrw * 100;
      r.gap = r.bigIndex === null ? null : r.index - r.bigIndex;
      r.implied = base.krw / r.unit;
      r.bigImplied = r.burger ? base.bigKrw / r.burger.local_price : null;
      // Within each country, the common exchange rate cancels. The price
      // premium uses the inverse of the corresponding quantity ratio.
      r.gramsPerBurger = r.burger ? 100 * r.burger.local_price / r.unit : null;
      r.relativePremium = r.gramsPerBurger === null ? null : (baseGrams / r.gramsPerBurger - 1) * 100;
      r.wonSignal = (r.implied / r.rate - 1) * 100;
      r.bigWonSignal = r.bigImplied === null ? null : (r.bigImplied / r.rate - 1) * 100;
      if (!r.similar) reference.push(r);
      else {
        if (ranked.some(s => s.iso === r.iso)) throw Error('대표 상품을 다시 선정해야 합니다. ' + r.name);
        ranked.push(r);
      }
    }
    ranked.sort((a,b) => b.index-a.index);
    return {countries, ranked, paired:ranked.filter(r => r.burger), reference, base, mode};
  }

  // Change KRW per local currency unit only. Keep the Korean price bases
  // and the observed local price tags fixed for this hypothetical scenario.
  function simulate(r, factor) {
    if (!Number.isFinite(factor) || factor <= 0) throw new RangeError('환율 배수는 양수여야 합니다.');
    const scale = value => value === null ? null : value * factor;
    return {
      index:scale(r.index), bigIndex:scale(r.bigIndex), gap:scale(r.gap),
      krw:scale(r.krw), bigKrw:scale(r.bigKrw), rate:scale(r.rate)
    };
  }

  function csv(rows, mode, fxDate) {
    const quote = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const headers = ['국가코드','국가','구분','가격 기준','판매처','상품명','중량(g)','통화','봉지 가격','100g 현지가','100g 원화','만두지수','빅맥 현지가','빅맥 원화','빅맥 비교지수','차이(지수 포인트)','만두 확인일','빅맥 조사일','환율 기준일','원/현지통화','출처','관측 ID',
      '빅맥 한 개 값에 해당하는 만두(g)','빅맥 대비 만두 상대가격 차이(한국 대비 %)',
      '만두 내재환율(원/현지통화 1단위)','빅맥 내재환율(원/현지통화 1단위)',
      '만두 내재환율의 시장환율 대비 차이(%)','빅맥 내재환율의 시장환율 대비 차이(%)'];
    const records = rows.map(r => [r.iso,r.name,r.similar?'유사 제품':'다른 제품 · 참고',mode==='regular'?'단품 정가':'조사일 표시가',
      r.obs.merchant,r.obs.product,r.obs.grams,r.obs.currency,r.price,r.unit,r.krw,r.index,r.burger?.local_price,
      r.bigKrw,r.bigIndex,r.gap,r.obs.checked_date,r.burger?.date,fxDate,r.rate,r.obs.source_url,r.obs.id,
      r.gramsPerBurger,r.relativePremium,r.implied,r.bigImplied,r.wonSignal,r.bigWonSignal]);
    return '\uFEFF'+[headers,...records].map(row => row.map(quote).join(',')).join('\r\n')+'\r\n';
  }
  const api = {classify,assess,build,simulate,csv};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BibigoPrices = api;
})(globalThis);
