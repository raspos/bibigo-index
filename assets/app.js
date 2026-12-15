(async () => {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = window.BibigoPrices;
  const load = async name => {
    if (window.surveySnapshot) return window.surveySnapshot[name];
    const response = await fetch('data/mandu-bigmac/' + name + '.json');
    if (!response.ok) throw Error(name);
    return response.json();
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, s => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[s]);
  const fmt = (value, digits=0) => value == null ? '—' : value.toLocaleString('ko-KR', {maximumFractionDigits:digits});
  const won = (value, digits=0) => value == null ? '—' : fmt(value,digits)+'원';
  const idx = value => fmt(value,1);
  const signed = value => (value > 0 ? '+' : '') + idx(value);
  const observed = '행사 포함 표시가';
  const regular = '단품 정가';
  const codes = {
    KOR:'KR', JPN:'JP', HKG:'HK', TWN:'TW', SGP:'SG', MYS:'MY', VNM:'VN', THA:'TH', IDN:'ID',
    PHL:'PH', AUS:'AU', NZL:'NZ', USA:'US', CAN:'CA', GBR:'GB', IRL:'IE', DEU:'DE', FRA:'FR',
    NLD:'NL', BEL:'BE', AUT:'AT', CZE:'CZ', HUN:'HU', ROU:'RO', POL:'PL', ESP:'ES', ITA:'IT',
    GRC:'GR', NOR:'NO', SWE:'SE', CHE:'CH', DNK:'DK', FIN:'FI', ARE:'AE', CHL:'CL', ARG:'AR'
  };
  const english = new Intl.DisplayNames(['en'], { type:'region' });
  const flag = window.marketFlag;
  const pathsReady = load('world_paths').catch(() => null);
  const [obs, burgers, fx] = await Promise.all(['mandu_observations','bigmac_jul2026','fx_20261016'].map(load));
  const snapshots = Object.fromEntries(['regular','observed'].map(m => [m,api.build(obs,burgers,fx,m)]));
  const countries = snapshots.regular.countries;
  const findCountry = iso => countries.find(c => c.iso === iso);
  const params = new URL(location.href).searchParams;
  const initialCode = params.get('country')?.toUpperCase();
  let active = countries.find(c => [c.iso, codes[c.iso]].includes(initialCode))?.iso || 'JPN';
  let product = params.get('item');
  let data = params.get('price') === 'observed' ? snapshots.observed : snapshots.regular;
  let paired = params.get('view') === 'paired';
  let panel = 'insight';
  const economics=window.makePriceStory({$,api,flag,fmt,won,idx,signed,esc,snapshots});
  let compareSelection = true;
  const mobile = window.matchMedia('(max-width: 900px)');
  let returnControl;
  let updateMap = () => {};
  const basis = () => data.mode === 'regular' ? regular : observed;
  const field = (label,value) => '<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>';
  function urlForState() {
    const url = new URL(location.href);
    url.searchParams.set('country', codes[active]);
    if (product) url.searchParams.set('item',product);
    else url.searchParams.delete('item');
    if (data.mode === 'observed') url.searchParams.set('price','observed');
    else url.searchParams.delete('price');
    if (paired) url.searchParams.set('view','paired');
    else url.searchParams.delete('view');
    return url;
  }
  function syncUrl(hash) {
    const url = urlForState();
    if (hash) url.hash = hash;
    if (location.protocol !== 'file:') history.replaceState(null, '', url);
  }
  function openReceipt() {
    if (!mobile.matches || $('sheet').open) return;
    returnControl = document.activeElement;
    $('sheet').append(document.querySelector('.ticket-head'),$('country'));
    $('sheet').showModal();
    $('sheet').scrollTop=0;
    document.body.classList.add('reading');
    $('sheet-close').focus({preventScroll:true});
  }
  function restoreReceipt() {
    if ($('sheet').open) return;
    document.querySelector('.ticket').prepend(document.querySelector('.ticket-head'));
    $('side').append($('country'));
    document.body.classList.remove('reading');
    returnControl?.focus?.({preventScroll:true});
  }
  $('sheet-close').onclick=()=>$('sheet').close();
  $('sheet').addEventListener('close',restoreReceipt);
  $('sheet').addEventListener('click',e=>{
    const bounds=$('sheet').getBoundingClientRect();
    if (e.target===$('sheet') && (e.clientY<bounds.top || e.clientX<bounds.left || e.clientX>bounds.right)) $('sheet').close();
  });
  mobile.addEventListener('change',()=>{if (!mobile.matches && $('sheet').open) $('sheet').close()});
  function select(iso, item=null) {
    if (!findCountry(iso)) return;
    active = iso;
    product = item;
    compareSelection = true;
    $('seller-info').open = $('fx-analysis').open = false;
    renderCountry();
    syncUrl(panel);
    openReceipt();
    if ($('sheet').open) $('sheet').scrollTop=0;
    else if ($('side').getBoundingClientRect().bottom < 260) $('country').scrollIntoView({block:'nearest'});
  }
  function title() {
    const size = panel==='ranking' ? viewRows().length : panel==='world' ? countries.length : null;
    $('view-title').textContent=({ranking:'나라별 가격 순위',world:'세계 만두 지도',compare:'두 나라 비교'})[panel] || '';
    $('count').textContent=size ? size+'개국' : '';
    $('count').hidden=!size;
    $('basis').textContent=panel==='world' ? '36개국에서 수집한 45건입니다. 출처나 재고를 확인하지 못한 가격은 순위에서 뺐습니다.' :
      panel==='insight' ? '36개국 조사 · 한국 포함 '+data.paired.length+'개국의 유사 제품과 빅맥 비교 · '+basis()+' · 각 상품의 한국 가격 = 100' :
      '한국 100g당 '+won(data.base.krw,2)+' 기준 · '+basis()+' · '+(paired||panel==='compare'?'빅맥 7월 1일, ':'')+'만두 10월 17일 조사 · 환율 10월 16일 적용';
  }
  function readEconomy() {
    const eligible=data.paired.some(r=>r.iso===active && r.iso!=='KOR' && !product);
    let notice='';
    if (!eligible) {
      notice=active==='KOR'?'한국은 두 지수의 기준입니다. 일본과 비교해 보세요.':
        findCountry(active).name+' 상품은 '+basis()+' 기준으로 만두와 빅맥을 함께 비교할 수 없어 일본 사례를 보여드립니다.';
    }
    const code=economics.render(data,eligible?active:'JPN',notice);
    if (active!==code || product) {
      active=code;
      product=null;
      compareSelection=true;
      renderCountry();
      syncUrl('insight');
    }
  }
  function showPanel(id, scroll=false) {
    const section = ['insight','ranking','world','compare','sources'].includes(id) ? id :
      ['rules','methodology','formula','economics','records'].includes(id) ? 'sources' :
      id==='paired-map' ? 'world' : ['country','fx-analysis','ppp'].includes(id) ? 'ranking' : 'insight';
    if ($('sheet').open) $('sheet').close();
    panel=section;
    $('explore').hidden=panel==='sources';
    $('workspace').hidden= !['ranking','world'].includes(panel);
    for (const k of ['insight','ranking','world','compare','sources']) $(k).hidden=k!==panel;
    $('rank-cover').hidden=panel!=='ranking';
    $('econ-cover').hidden=$('econ-countries').hidden=panel!=='insight';
    $('section-heading').hidden=panel==='insight';
    if (panel==='insight') readEconomy();
    for (const nav of document.querySelectorAll('nav a')) {
      if (nav.hash==='#'+panel) nav.setAttribute('aria-current','page');
      else nav.removeAttribute('aria-current');
    }
    if (panel==='sources') $('rules').open=$('formula').open=true;
    if (panel==='compare' && compareSelection) {
      const selected = [...data.ranked,...data.reference].find(r=>r.iso===active && (!product || r.obs.id===product));
      if (selected) {
        $('left').value=data.base.obs.id;
        $('right').value=selected.iso==='KOR'?data.ranked.find(r=>r.iso!=='KOR').obs.id:selected.obs.id;
        duo();
      } else {
        comparisonNotice(findCountry(active).name+' 가격은 '+basis()+' 기준으로 비교할 수 없어 기존 조합을 표시합니다.');
      }
      compareSelection=false;
    }
    title();
    if (scroll) window.scrollTo(0,0);
    if (['country','fx-analysis','ppp'].includes(id)) {
      if (id!=='country' && !$('fx-analysis').hidden) $('fx-analysis').open=true;
      if (mobile.matches) openReceipt();
      else $('country').scrollIntoView({block:'start'});
    }
    if (['rules','formula','economics','records'].includes(id)) {
      $(id).open=true;
      $(id).scrollIntoView({block:'start'});
    }
  }
  function intro() {
    const {base,ranked,paired:matches}=data;
    $('home-price').textContent=won(base.krw);
    for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',b.dataset.mode===data.mode);
    $('all').innerHTML='만두 가격 <small>'+ranked.length+'</small>';
    $('both').innerHTML='빅맥과 비교 <small>'+matches.length+'</small>';
    $('other-title').textContent='다른 맛·구성의 참고 상품 '+data.reference.length+'건';
    $('refs').innerHTML=data.reference.map(r=>'<button data-country="'+r.iso+'" data-item="'+esc(r.obs.id)+'">'+flag(r.iso)+'<strong>'+esc(r.name)+'</strong><span class="ref-label">'+esc(r.obs.product)+'</span><b>'+won(r.krw)+'</b></button>').join('');
  }
  function ordering() {
    const options = [['index','높은 가격순'],['low','낮은 가격순']];
    if (paired) options.push(['bigIndex','빅맥 높은 순'],['gap','지수 차이 큰 순']);
    const prev = $('sort').value;
    $('sort').replaceChildren(...options.map(([id,text])=>new Option(text,id)));
    $('sort').value = options.some(([key])=>key===prev) ? prev : 'index';
  }
  function viewRows() {
    const key = $('sort').value;
    return [...(paired ? data.paired : data.ranked)].sort((a,b) =>
      key==='low' ? a.index-b.index : key==='gap' ? Math.abs(b.gap)-Math.abs(a.gap) : b[key]-a[key]);
  }
  function chart() {
    $('all').setAttribute('aria-pressed',!paired);
    $('both').setAttribute('aria-pressed',paired);
    const rows=viewRows();
    const foreign=(paired ? data.paired : data.ranked).filter(r=>r.iso!=='KOR');
    const high=foreign[0], low=foreign.at(-1);
    $('lead-price').textContent=won(high.krw);
    $('lead-country').textContent=high.name;
    $('multiple').textContent=fmt(high.index/100,2)+'배';
    $('finding').innerHTML='<span>해외 '+foreign.length+'개국 중</span><span>최고 <b>'+esc(high.name)+' '+won(high.krw)+'</b></span><span>최저 <b>'+esc(low.name)+' '+won(low.krw)+'</b></span>';
    $('legend').innerHTML='<span>순위</span><span>국가</span><span class="measure">'+(paired?'<i></i>만두 <i></i>빅맥':'만두지수 <b>한국 = 100</b>')+'</span><span>100g 가격</span><span>'+(paired?'지수 차이':'한국 대비')+'</span>';
    const max=Math.ceil(Math.max(...rows.map(r=>Math.max(r.index,paired?r.bigIndex:0)))/50)*50;
    const bar=(v,type)=>'<span class="bar '+type+'"><i style="--amount:'+100*v/max+'%"></i><b>'+idx(v)+'</b></span>';
    $('chart').innerHTML=rows.map((r,i)=>{
      const delta=paired ? signed(r.gap)+'p' : r.iso==='KOR' ? '기준' : signed(r.index-100)+'%';
      return '<button data-country="'+r.iso+'" aria-pressed="'+(r.iso===active&&!product)+'" class="rank-row'+(r.iso==='KOR'?' home':'')+'" aria-label="'+(i+1)+'위 '+esc(r.name)+' 100g '+won(r.krw)+' 만두지수 '+idx(r.index)+(paired?' 빅맥 '+idx(r.bigIndex)+' 차이 ':' 한국 대비 ')+delta+' 상세 보기">'+
        '<span class="order">'+(i+1)+'</span><span class="place">'+flag(r.iso)+esc(r.name)+'</span>'+
        '<span class="bars" style="--base:'+10000/max+'%">'+bar(r.index,'mandu')+(paired?bar(r.bigIndex,'burger'):'')+'</span>'+
        '<b class="result">'+won(r.krw)+'</b><span class="diff">'+delta+'</span><span aria-hidden="true" class="chevron">›</span></button>';
    }).join('');
    $('chart-note').textContent=paired?'두 상품 모두 한국을 100으로 봅니다. 지수 차이는 만두에서 빅맥을 뺀 값입니다.':'조사한 36개국 중 비슷한 상품의 판매가를 확인한 나라입니다. 점선은 한국 가격입니다.';
    title();
  }
  function audit(row) {
    const meta = api.assess(row,fx,data.mode);
    const reason = meta.reasons.length ? meta.reasons.join(' · ') : meta.similar ? '순위 반영' : '다른 제품 · 참고';
    const money = value => value==null ? '미확인' : fmt(value,3)+' '+row.currency;
    const link = /^https?:\/\//.test(row.source_url) ? '<a href="'+esc(row.source_url)+'" target="_blank" rel="noopener noreferrer">판매처 ↗</a>' : '';
    const detail = !meta.primary || !meta.sold ?
      '조사 기록 '+money(row.listed_price)+' · 순위 제외' :
      '단품 정가 '+money(meta.regular)+' · 조사일 표시가 '+money(meta.observed);
    return '<article class="audit"><div><b>'+esc(row.country_ko)+' · '+esc(row.merchant)+'</b><small>'+esc(reason)+'</small></div><p>'+esc(row.product)+' · '+fmt(row.grams,3)+'g</p><p>'+esc(detail)+'</p><div><small>'+esc(row.checked_date)+' · '+esc(meta.status)+'</small>'+link+'</div></article>';
  }
  function choices() {
    const q = $('search').value.toLowerCase().trim();
    const list = countries.filter(c => [c.name,c.iso,codes[c.iso],english.of(codes[c.iso]),c.iso==='GBR'?'UK':''].some(s=>s.toLowerCase().includes(q)));
    $('choices').innerHTML = list.map(c => '<button data-country="'+c.iso+'" aria-pressed="'+(c.iso===active)+'">'+flag(c.iso)+esc(c.name)+'</button>').join('') || '<p>일치하는 국가가 없습니다.</p>';
  }
  function exchange(r) {
    $('fx-analysis').hidden = !r || r.iso==='KOR';
    if ($('fx-analysis').hidden) return;
    $('exchange').innerHTML = '<p>현지통화 1단위('+r.obs.currency+')당 원화입니다. 한국 가격을 현지 가격으로 나누면 두 판매처의 가격이 같아지는 가상 환율을 구할 수 있습니다.</p>'+
      '<dl class="fx">'+field('10월 16일 시장환율',won(r.rate,4))+field('만두 내재환율',won(r.implied,4))+field('빅맥 내재환율',won(r.bigImplied,4))+
      field('만두 기준 원화 가치',economics.pct(r.wonSignal))+field('빅맥 기준 원화 가치',economics.pct(r.bigWonSignal))+'</dl>'+
      '<p>시장환율과 비교한 내재환율의 차이입니다. 음수는 해당 상품 기준 원화 저평가, 양수는 고평가 방향입니다. 한 매장의 상품 가격으로 적정 환율을 판단할 수 없습니다.</p>';
  }
  function renderCountry() {
    const c = findCountry(active);
    const note = window.BibigoNotes[active];
    const refs = data.reference.filter(r=>r.iso===active);
    const chosenRef = refs.find(r=>r.obs.id===product);
    const main = !chosenRef && data.ranked.find(r=>r.iso===active);
    const r = chosenRef || main || refs[0];
    if (!chosenRef) product = null;
    $('market').value = $('detail-market').value = active;
    $('status').textContent = main ? basis()+' · 순위 포함' : refs.length ? '다른 제품 · 참고용' : '순위 제외';
    $('flag').innerHTML=flag(c.iso);
    $('copy-status').textContent = '';
    for (const b of document.querySelectorAll('.rank-row')) b.setAttribute('aria-pressed',b.dataset.country===active && !product);
    let html='';
    if (r) {
      const extra=r.krw-data.base.krw;
      const currency=esc(r.obs.currency);
      const productLabel=esc(r.obs.product);
      const discount=r.price<r.regular;
      html='<div class="amount"><span>'+(main?'만두 100g':'참고 상품 100g')+' · '+basis()+'</span><strong>'+won(r.krw)+'</strong>'+
        '<b>'+(r.iso==='KOR'&&main ? '비교 기준' : '한국보다 '+won(Math.abs(extra))+(extra>0?' 비싸요':' 저렴해요'))+'</b></div>'+
        '<dl class="slip">'+field('만두지수',idx(r.index))+field('현지 한 봉지',fmt(r.price,3)+' '+currency+' / '+fmt(r.obs.grams,3)+'g')+
        field('현지 100g',fmt(r.unit,3)+' '+currency)+field('판매처',r.obs.merchant)+
        (r.burger ? field('빅맥 한 개',won(r.bigKrw))+field('빅맥 비교지수',idx(r.bigIndex))+field('지수 차이',signed(r.gap)+'p'):'')+'</dl>'+
        '<p class="item">'+productLabel+(discount?' · 할인 적용':'')+'</p>';
      if (main && r.iso!=='KOR') {
        html+='<div class="ticket-economy"><p>'+economics.statement(r)+'</p>'+
          (r.burger ? '<a href="#insight">두 상품의 환율 비교 →</a>' : '<p>만두 가격이 같아지는 환율은 1 '+currency+'당 '+won(r.implied,2)+'으로 시장환율보다 '+idx(Math.abs(r.wonSignal))+'% '+(r.wonSignal<0?'낮습니다.':'높습니다.')+'</p>')+'</div>';
      }
    } else {
      const why=[...new Set(c.rows.flatMap(o=>api.assess(o,fx,data.mode).reasons))];
      html='<div class="amount"><span>'+basis()+'</span><h3>가격 비교에서 제외했어요</h3><p>'+esc(why.join(' · '))+'</p></div>';
      if (active==='HKG') html+='<button class="action" id="show-hk">할인가 포함해 보기 →</button>';
    }
    const tip=active==='SGP' ? '<p>한국과 싱가포르 모두 행사 가격을 적용하면 만두지수는 188.6에서 143.9로, 빅맥과의 차이는 52.5에서 7.8포인트로 줄어듭니다.</p>' : '';
    html+='<div class="insight"><h3>'+esc(note.title)+'</h3><p>'+esc(note.body)+'</p>'+tip+'</div>';
    if (r && active!=='KOR') html+='<a href="#compare" class="compare-link">한국과 나란히 비교하기 <span aria-hidden="true">→</span></a>';
    $('story').innerHTML = html;
    $('evidence').innerHTML=c.rows.map(audit).join('');
    exchange(r);
    for (const b of $('choices').querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.country===active);
    updateMap(active,data.ranked.map(m=>m.iso));
  }
  const getVs = id => [...data.ranked,...data.reference].find(r => r.obs.id===$(id).value);
  function comparisonNotice(text) {
    $('vs-alert').textContent=text;
    $('vs-alert').hidden=!text;
  }
  function duo() {
    comparisonNotice('');
    const a = getVs('left'), b = getVs('right');
    for (const id of ['left','right']) {
      const other = id==='left' ? b.iso : a.iso;
      for (const op of $(id).options) op.disabled = op.dataset.iso===other;
    }
    const metric = (label,f) => '<tr><th scope="row">'+label+'</th><td>'+esc(f(a))+'</td><td>'+esc(f(b))+'</td></tr>';
    $('flag-left').innerHTML=flag(a.iso);
    $('flag-right').innerHTML=flag(b.iso);
    const hi=a.krw>b.krw?a:b, lo=hi===a?b:a;
    const verdict=hi.krw===lo.krw?'두 가격이 같아요':esc(hi.name)+'에서 100g에 <b>'+won(hi.krw-lo.krw)+'</b> 더 비싸요';
    const scores=[a,b].map((r,i)=>'<div><span>'+esc(r.name)+'</span><b>'+won(r.krw)+'</b><i style="--amount:'+r.krw*100/hi.krw+'%"></i></div>').join('');
    const relative = a.burger && b.burger ? a.gramsPerBurger/b.gramsPerBurger-1 : null;
    const summary = relative===null ? '한쪽의 빅맥 가격을 확인할 수 없어 두 나라의 상품 간 상대가격은 비교할 수 없습니다.' :
      '빅맥 한 개 값에 해당하는 만두는 '+esc(a.name)+' '+fmt(a.gramsPerBurger)+'g, '+esc(b.name)+' '+fmt(b.gramsPerBurger)+'g입니다. 빅맥에 견준 만두의 상대가격은 '+esc(b.name)+'에서 '+esc(a.name)+'보다 <b>'+idx(Math.abs(relative)*100)+'% '+(relative>0?'높습니다.':'낮습니다.')+'</b> 공통 환율을 바꿔도 이 비율은 같습니다.';
    $('duo').innerHTML='<div class="verdict">'+verdict+'</div><div class="scores">'+scores+'</div>'+
      '<p class="relative-note">'+summary+(!a.similar||!b.similar?' <strong>구성이 다른 참고 상품을 포함한 비교입니다.</strong>':'')+'</p>'+
      '<table><thead><tr><th>항목</th><th>'+esc(a.name)+'</th><th>'+esc(b.name)+'</th></tr></thead><tbody>'+
      metric('상품 구성',r=>r.similar?'유사 제품':'참고 상품')+metric('만두 100g',r=>won(r.krw,2))+
      metric('만두지수',r=>idx(r.index))+metric('빅맥 한 개',r=>won(r.bigKrw,2))+metric('빅맥 비교지수',r=>idx(r.bigIndex))+
      metric('지수 차이',r=>r.gap==null?'—':signed(r.gap)+'p')+metric('현지통화 1단위',r=>won(r.rate,4)+' / '+r.obs.currency)+
      metric('만두 내재환율',r=>won(r.implied,4))+metric('빅맥 내재환율',r=>won(r.bigImplied,4))+
      metric('만두 기준 원화 가치',r=>economics.pct(r.wonSignal))+metric('빅맥 기준 원화 가치',r=>economics.pct(r.bigWonSignal))+
      metric('빅맥 한 개 값의 만두',r=>r.burger?fmt(r.gramsPerBurger)+'g':'—')+
      metric('제품명',r=>r.obs.product)+metric('판매처',r=>r.obs.merchant)+'</tbody></table>';
  }
  function populateVs() {
    $('vs-note').textContent = basis()+' 기준입니다. 두 지수는 각각 한국을 100으로 봅니다. 원화 가치는 상품별 내재환율이 시장환율과 얼마나 다른지 나타냅니다. 음수는 해당 상품 기준 저평가, 양수는 고평가 방향입니다. 자료가 없는 항목은 —로 표시합니다.';
    const available = [...data.ranked,...data.reference];
    const previous = ['left','right'].map(id=>$(id).value);
    const missing = previous.find(value=>value && !available.some(r=>r.obs.id===value));
    const other = available.find(r=>r.obs.id===previous[1]);
    for (const [i,id] of ['left','right'].entries()) {
      $(id).replaceChildren();
      for (const [name,rows] of [['유사 제품',data.ranked],['다른 제품 · 참고',data.reference]]) {
        const group = document.createElement('optgroup');
        group.label = name;
        for (const r of [...rows].sort((a,b)=>a.name.localeCompare(b.name,'ko'))) {
          const option = new Option(r.name+(r.similar?'':' · 참고 / '+r.obs.product),r.obs.id);
          option.dataset.iso = r.iso;
          group.append(option);
        }
        $(id).append(group);
      }
      const allowed = available.filter(r=>r.iso!==(i===0 ? other?.iso : getVs('left').iso));
      $(id).value = (allowed.find(r=>r.obs.id===previous[i]) ||
        allowed.find(r=>r.iso===(i===0?'KOR':'ESP')) || allowed[0]).obs.id;
    }
    duo();
    if (missing) {
      const country=obs.find(o=>o.id===missing);
      const replacement=getVs(previous[0]===missing?'left':'right');
      comparisonNotice(country.country_ko+' 상품은 '+basis()+' 자료가 없어 '+replacement.name+' 상품으로 바꿨습니다.');
    }
  }
  function showRecords() {
    const q=$('source-filter').value.trim().toLowerCase();
    $('raw').innerHTML=countries.flatMap(c=>c.rows.filter(o=>
      [c.name,c.iso,o.product,o.merchant].some(x=>x.toLowerCase().includes(q))).map(audit)).join('') || '<p>검색 결과가 없습니다.</p>';
  }
  function render() {
    intro(); ordering(); chart(); renderCountry(); populateVs(); showRecords();
  }
  function changeMode(mode) {
    data=snapshots[mode];
    render();
    if (panel==='insight') readEconomy();
    syncUrl(panel);
  }
  $('source-filter').oninput=showRecords;
  $('swap').onclick=()=>{
    const before=$('left').value;
    $('left').value=$('right').value;
    $('right').value=before;
    duo();
  };
  for (const id of ['market','detail-market']) {
    $(id).replaceChildren(...countries.map(c=>new Option(c.name,c.iso)));
    $(id).onchange = e=>select(e.target.value);
  }
  for (const id of ['left','right']) $(id).onchange = duo;
  $('search').oninput = choices;
  choices();
  $('search').onkeydown = e => {
    if (e.key==='Enter') $('choices').querySelector('button')?.click();
  };
  $('sort').onchange = chart;
  document.addEventListener('click', e=>{
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.economy) {
      active=b.dataset.economy;
      product=null;
      compareSelection=true;
      readEconomy();
      renderCountry();
      syncUrl(panel);
    }
    if (b.dataset.country) select(b.dataset.country,b.dataset.item);
    if (b.dataset.mode) changeMode(b.dataset.mode);
    if (b.id==='show-hk') { changeMode('observed'); }
    if (b.id==='all' || b.id==='both') {
      paired = b.id==='both';
      if (!(paired?data.paired:data.ranked).some(r=>r.iso===active) || product) {
        active=(paired?data.paired:data.ranked)[0].iso; product=null;
        compareSelection=true;
      }
      syncUrl(panel); ordering(); chart(); renderCountry();
    }
  });
  $('csv').onclick = () => {
    const link = document.createElement('a');
    const blob = new Blob([api.csv(viewRows(),data.mode,fx.date)],{type:'text/csv;charset=utf-8;'});
    link.href = URL.createObjectURL(blob);
    link.download = 'bibigo-20261017-'+data.mode+(paired?'-paired':'')+'.csv';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  };
  const offline=location.protocol==='file:';
  if (offline) {
    $('share').setAttribute('aria-label','가격 요약 복사');
    $('share').title='가격 요약 복사';
  }
  $('share').onclick=async ()=>{
    const url=urlForState();
    url.hash='country';
    const r=[...data.ranked,...data.reference].find(row=>row.iso===active && (!product||row.obs.id===product));
    const text=offline ? '비비고지수 · '+findCountry(active).name+' · '+(r ? basis()+' 100g '+won(r.krw)+' ('+r.obs.product+')' : '순위 제외')+' · 2026년 10월 조사' : url.href;
    try {
      await navigator.clipboard.writeText(text);
      $('copy-status').textContent=offline?'가격 요약을 복사했습니다.':'가격표 링크를 복사했습니다.';
    } catch {
      const input=document.createElement('input');
      input.value=text;
      input.readOnly=true;
      input.setAttribute('aria-label','복사할 내용');
      $('copy-status').replaceChildren(input); input.select();
    }
  };
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const id=link.hash.slice(1);
    if (id==='top' && link.closest('footer')) {
      window.scrollTo(0,0);
      document.querySelector('nav [aria-current]').focus({preventScroll:true});
      return;
    }
    if (link.classList.contains('compare-link')) compareSelection=true;
    if (link.id==='read-all') {
      paired=true; ordering(); chart(); renderCountry();
    }
    if (link.id==='read-shop') {
      $('seller-info').open=true;
      $('fx-analysis').open=true;
    }
    if (location.hash!==link.hash) history.pushState(null,'',link.hash);
    showPanel(id,true);
    if (id==='ranking' && link.classList.contains('skip')) $('view-title').focus();
  });
  window.addEventListener('popstate',()=>{
    const q=new URL(location.href).searchParams;
    active=countries.find(c=>[c.iso,codes[c.iso]].includes(q.get('country')?.toUpperCase()))?.iso||'JPN';
    product=q.get('item');
    data=q.get('price')==='observed'?snapshots.observed:snapshots.regular;
    paired=q.get('view')==='paired';
    render(); showPanel(location.hash.slice(1),true);
  });
  render();
  $('loading').hidden=true;
  showPanel(location.hash.slice(1) || (initialCode ? 'country' : paired ? 'ranking' : 'insight'));
  const paths=await pathsReady;
  if (paths && window.PriceMap) {
    updateMap=window.PriceMap.mount($('map'),paths,countries,select);
    updateMap(active,data.ranked.map(r=>r.iso));
  } else $('map').textContent='지도를 불러오지 못했습니다. 목록에서 나라를 선택해 주세요.';
})().catch(error=>{
  console.error(error);
  document.getElementById('loading').hidden = false;
  document.getElementById('loading').innerHTML = '자료를 불러오지 못했습니다. <a href="">다시 시도</a> · <a href="#sources">원자료 확인</a>';
});
