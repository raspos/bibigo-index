// Use the survey's own denominators throughout. Simulated rates stay inside the experiment.
'use strict';
window.makePriceStory = function ({$,api,flag,fmt,won,idx,signed,esc,snapshots}) {
  const places = ['JPN','USA','NZL','SGP','HKG'];
  const units = {JPN:'100엔',USA:'1미국달러',NZL:'1뉴질랜드달러',SGP:'1싱가포르달러',HKG:'1홍콩달러'};
  const unit = r=>units[r.iso] || '1 '+r.obs.currency;
  const currency = (r,rate)=>won(rate*(r.iso==='JPN'?100:1),1);
  const pct = x=>x==null?'—':signed(x)+'%';
  const signal = n=>n<0?'저평가':n>0?'고평가':'기준';
  const words = delta=>idx(Math.abs(delta))+'% '+(delta>0?'비쌉니다':'저렴합니다');
  let row, base, currentMode;

  function headline(r) {
    const food = r.index-100, burger = r.bigIndex-100;
    const one = '<b>'+idx(Math.abs(food))+'% '+(food>0?'비싸고':'저렴하고')+'</b>';
    return esc(r.name)+'에서 만두 100g은 한국보다 '+one+', 빅맥 한 개는 <b>'+words(burger)+'</b>.';
  }
  function statement(r) {
    if (r.iso==='KOR') return '한국 가격은 두 지수의 기준입니다. 두 상품 모두 100에서 출발합니다.';
    if (!r.burger) return '비교할 현지 빅맥 가격이 없어 만두 기준만 계산했습니다.';
    if (r.wonSignal*r.bigWonSignal<0)
      return '만두 기준으로는 원화가 <b>'+signal(r.wonSignal)+'</b>, 빅맥 기준으로는 <b>'+signal(r.bigWonSignal)+'</b>된 것으로 보입니다.';
    return '두 상품 모두 원화 <b>'+signal(r.wonSignal)+'</b>를 가리키지만, 그 폭은 <b>'+idx(Math.abs(r.wonSignal-r.bigWonSignal))+'%p</b> 다릅니다.';
  }
  function priceBars(r) {
    const scale=Math.ceil(Math.max(125,r.index+10,r.bigIndex+10)/25)*25;
    const bar=(label,price,domestic,value,kind)=>
      '<div class="price-line '+kind+'"><div><strong>'+label+'</strong><b>'+pct(value-100)+'</b></div>'+
      '<div class="track" style="--home:'+10000/scale+'%"><i style="width:'+100*value/scale+'%"></i><b>'+idx(value)+'</b></div>'+
      '<small>한국 '+won(domestic)+' <span>·</span> '+esc(r.name)+' '+won(price)+'</small></div>';
    $('read-prices').innerHTML=bar('비비고 만두 100g',r.krw,base.krw,r.index,'dumpling')+bar('빅맥 한 개',r.bigKrw,base.bigKrw,r.bigIndex,'sandwich');
    $('read-gap').innerHTML='한국 가격을 각각 100으로 놓으면, 만두지수가 빅맥 비교지수보다 <b>'+idx(Math.abs(r.gap))+'포인트</b> '+(r.gap>=0?'높습니다.':'낮습니다.');
  }
  function rateTable(r) {
    const line=(label,price,diff,kind)=>'<div class="rate-line '+kind+'"><span>'+label+'</span><strong>'+currency(r,price)+'</strong><b>'+(diff==null?'기준':pct(diff))+'</b></div>';
    $('rate-unit').textContent=unit(r)+'당';
    $('read-rates').innerHTML=line('시장환율',r.rate,null,'market')+line('만두 내재환율',r.implied,r.wonSignal,'dumpling')+line('빅맥 내재환율',r.bigImplied,r.bigWonSignal,'sandwich');
    $('read-signal').innerHTML=statement(r)+' <span>한 상품으로 적정 환율을 판단하기 어려운 이유입니다.</span>';
  }
  function weights(r) {
    const max=Math.max(base.gramsPerBurger,r.gramsPerBurger);
    $('weights').innerHTML=[base,r].map(s=>'<div class="weight"><span>'+flag(s.iso)+esc(s.name)+'</span><div><i style="width:'+100*s.gramsPerBurger/max+'%"></i></div><b>'+fmt(s.gramsPerBurger)+'g</b></div>').join('');
    $('read-ratio').innerHTML='빅맥에 견준 만두의 상대가격은 '+esc(r.name)+'에서 한국보다 <b>'+idx(Math.abs(r.relativePremium))+'% '+(r.relativePremium>=0?'높습니다.':'낮습니다.')+'</b> 각 나라의 두 가격을 같은 통화로 나누면 환율이 약분됩니다. 환율만 바꿔서는 이 차이가 사라지지 않습니다.';
  }
  function simulate(factor) {
    const s=api.simulate(row,factor);
    const slider=$('rate-slider');
    slider.value=String(factor*100);
    $('rate-result').textContent=unit(row)+' = '+currency(row,s.rate);
    $('rate-change').textContent=Math.abs(factor-1)<1e-7?'조사 당시 시장환율':'시장 대비 '+pct((factor-1)*100);
    slider.setAttribute('aria-valuetext',$('rate-result').textContent);
    for (const btn of document.querySelectorAll('[data-rate]')) btn.setAttribute('aria-pressed',Math.abs(row[btn.dataset.rate]-s.rate)<1e-7);
    const value=(label,price,index)=>'<div><span>'+label+'</span><strong>'+won(price)+'</strong><span>지수 '+idx(index)+'</span></div>';
    $('scenario').innerHTML=value('만두 100g',s.krw,s.index)+value('빅맥 한 개',s.bigKrw,s.bigIndex)+
      '<p>지수 차이 <b>'+signed(s.gap)+'포인트</b> · 현지 가격은 고정</p>';
  }
  $('rate-slider').oninput=e=>simulate(Number(e.target.value)/100);
  for (const b of document.querySelectorAll('[data-rate]')) b.onclick=()=>simulate(row[b.dataset.rate]/row.rate);
  function countryExample(r) {
    const note=window.BibigoNotes[r.iso];
    const comparisons={
      JPN:'일본 매장의 세전 가격을 쓰면 만두지수가 '+idx(r.index*498/537.84)+'입니다. 세금을 포함하면 '+idx(r.index)+'입니다. 세금을 어디까지 넣었는지만으로도 한국과의 격차가 달라집니다.',
      USA:'품절된 상품까지 넣으면 미국 만두가 훨씬 싸 보입니다. 두 나라를 비교하기 전에 같은 조건으로 살 수 있었는지부터 확인해야 합니다.',
      NZL:'호주산 만두를 들여오는 데 드는 비용을 알려면 현지 생산품의 가격과 출고가, 운송비를 추가로 비교해야 합니다.',
      HKG:'정가를 확인하지 못해 홍콩은 할인가를 포함할 때만 표시합니다. 한국에서도 같은 기준으로 행사 가격을 사용했습니다.',
      SGP:'한국과 싱가포르 양쪽의 가격 기준을 바꿔 보면 두 지수 차이가 정가 '+idx(snapshots.regular.paired.find(s=>s.iso==='SGP').gap)+'포인트에서 행사 가격 '+idx(snapshots.observed.paired.find(s=>s.iso==='SGP').gap)+'포인트로 좁혀집니다. 환율은 그대로입니다.'
    };
    $('read-case').innerHTML='<h3>'+esc(r.name)+' · '+esc(note.title)+'</h3><p>'+esc(note.body)+'</p><p>'+esc(comparisons[r.iso]||'')+'</p>';
  }
  function render(data,active,reason='') {
    const rows=places.map(code=>data.paired.find(r=>r.iso===code)).filter(Boolean);
    const next=rows.find(r=>r.iso===active)||rows[0];
    const changed=next!==row;
    row=next;
    base=data.base;
    if(currentMode!==data.mode) {
      $('econ-countries').innerHTML=rows.map(r=>'<button data-economy="'+r.iso+'">'+flag(r.iso)+esc(r.name)+'</button>').join('');
      currentMode=data.mode;
    }
    for (const b of $('econ-countries').querySelectorAll('button')) b.setAttribute('aria-pressed',b.dataset.economy===row.iso);
    $('econ-lead').innerHTML=headline(row);
    $('econ-notice').hidden=!reason;
    $('econ-notice').textContent=reason;
    priceBars(row);
    rateTable(row);
    weights(row);
    countryExample(row);
    $('rate-label').textContent=row.name+' · 가상 환율';
    $('read-shop').textContent=row.name+' 판매처와 가격표 ↗';
    if (changed) {
      const slider=$('rate-slider');
      slider.min=Math.max(1,Math.floor(100*Math.min(row.implied,row.bigImplied,row.rate)/row.rate)-12);
      slider.max=Math.ceil(100*Math.max(row.implied,row.bigImplied,row.rate)/row.rate)+12;
      simulate(1);
    }
    return row.iso;
  }
  return {render,statement,pct};
};
