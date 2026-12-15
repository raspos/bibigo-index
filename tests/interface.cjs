// Optional integration test. Requires jsdom 26 and the HTML from tools/preview.cjs.
const {JSDOM, VirtualConsole} = require('jsdom');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(process.argv[2],'utf8');
const issues = [];
async function openPage(query, mobile=false) {
  const console = new VirtualConsole();
  console.on('jsdomError', e => issues.push(e));
  console.on('error', e => issues.push(e));
  const dom = new JSDOM(source, {
    url:'https://preview.example/'+query, runScripts:'dangerously', virtualConsole:console,
    pretendToBeVisual:true,
    beforeParse(w) {
      // jsdom provides document events, but no viewport layout or native dialogs.
      w.innerWidth=mobile ? 390 : 1280;
      w.matchMedia=media=>{
        const result = new w.EventTarget();
        const max = media.match(/max-width:\s*(\d+)px/);
        return Object.assign(result, {media, matches:Boolean(max && w.innerWidth <= Number(max[1]))});
      };
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.scrollTo=()=>{};
      w.HTMLDialogElement.prototype.showModal=function(){ this.open=true; };
      w.HTMLDialogElement.prototype.close=function(){
        if (!this.open) return;
        this.open=false;
        this.dispatchEvent(new w.Event('close'));
      };
      w.URL.createObjectURL=()=> 'blob:preview';
      w.URL.revokeObjectURL=()=>{};
      Object.defineProperty(w.navigator,'clipboard',{value:{
        writeText:async text=>{w.copied=text;}
      }});
      const anchorClick = w.HTMLAnchorElement.prototype.click;
      w.HTMLAnchorElement.prototype.click=function(){
        if (this.download) w.downloadName=this.download;
        else anchorClick.call(this);
      };
    }
  });
  await new Promise(resolve => dom.window.addEventListener('load',resolve,{once:true}));
  await frame(dom.window);
  assert.deepEqual(issues,[]);
  return dom.window;
}
const frame = w => new Promise(resolve => w.requestAnimationFrame(resolve));
function visible(node) {
  assert.ok(node, 'Missing panel or receipt');
  const w = node.ownerDocument.defaultView;
  for (let el=node; el; el=el.parentElement) {
    if (el.hidden || el.getAttribute('aria-hidden')==='true' ||
        w.getComputedStyle(el).display==='none') return false;
  }
  return true;
}
(async()=>{
  const w = await openPage('');
  const $ = id => w.document.getElementById(id);
  const all = selector => Array.from(w.document.querySelectorAll(selector));
  const set = (id,val) => {
    $(id).value=val;
    assert.equal($(id).value,val,'Missing option for #'+id);
    $(id).dispatchEvent(new w.Event('change',{bubbles:true}));
  };
  const click = sel => {
    const button = w.document.querySelector(sel);
    assert.ok(button,'Missing control '+sel);
    button.click();
  };
  const input = (id,val) => {
    $(id).value=val;
    $(id).dispatchEvent(new w.Event('input',{bubbles:true}));
  };
  const panels = ['insight','ranking','world','compare','sources'];
  const checkPanel = target => {
    assert.deepEqual(panels.filter(id=>visible($(id))), [target]);
    assert.deepEqual(all('nav [aria-current="page"]').map(a=>a.hash), ['#'+target]);
  };
  const go = async target => {
    click('nav a[href="#'+target+'"]');
    await frame(w);
    checkPanel(target);
  };
  checkPanel('insight');
  assert.equal($('market').value,'JPN');
  assert.match($('econ-lead').textContent,/18\.5\s*%/);
  assert.match($('econ-lead').textContent,/26\.1\s*%/);
  assert.match($('read-gap').textContent,/44\.5/);
  assert.match($('read-rates').textContent,/[-−]\s*15\.6\s*%/);
  assert.match($('read-rates').textContent,/\+\s*35\.2\s*%/);
  assert.match($('read-ratio').textContent,/60\.2\s*%/);
  const weights = $('weights').textContent;
  assert.match(weights,/521\s*g/);
  assert.match(weights,/325\s*g/);
  const scenario = $('scenario').textContent;
  const rateResult = $('rate-result').textContent;
  input('rate-slider','120');
  assert.equal($('rate-slider').value,'120');
  assert.notEqual($('scenario').textContent,scenario);
  assert.notEqual($('rate-result').textContent,rateResult);
  assert.equal($('weights').textContent,weights);
  click('[data-rate=implied]');
  assert.match($('scenario').textContent,/(?:^|[^\d.])100(?:\.0)?(?![\d.g])/);
  click('[data-rate=rate]');
  assert.equal($('rate-slider').value,'100');
  assert.equal($('scenario').textContent,scenario);
  click('[data-economy=SGP]');
  assert.match($('read-gap').textContent,/52\.5/);
  click('[data-mode=observed]');
  assert.match($('read-gap').textContent,/7\.8/);
  click('[data-mode=regular]');
  assert.match($('read-gap').textContent,/52\.5/);
  click('[data-economy=JPN]');
  assert.match($('read-gap').textContent,/44\.5/);
  await go('ranking');
  assert.ok(visible($('country')));
  assert.ok($('side').contains($('country')));
  assert.equal(all('.rank-row').length,8);
  assert.match($('home-price').textContent,/1,093/);
  click('.rank-row[data-country=JPN]');
  checkPanel('ranking');
  assert.equal($('detail-market').value,'JPN');
  assert.ok(visible($('country')));
  assert.match($('country').textContent,/118\.5/);
  await go('compare');
  assert.equal($('right').selectedOptions[0].dataset.iso,'JPN');
  click('footer a[href="#top"]');
  checkPanel('compare');
  assert.equal(w.location.hash,'#compare');
  await go('world');
  assert.equal(all('.pm-pin').length,36);
  assert.equal(all('.pm-pin[data-status=eligible]').length,8);
  assert.equal(all('.pm-pin[data-status=unavailable]').length,9);
  assert.equal(all('#market option').length,36);
  for (const pin of all('.pm-pin')) {
    pin.click();
    assert.equal($('market').value,pin.dataset.iso);
    assert.equal($('detail-market').value,pin.dataset.iso);
    assert.ok($('story').textContent.trim().length);
    assert.ok($('evidence').querySelector('a'));
    assert.equal(all('.pm-selected.pm-pin').length,1);
    assert.equal(pin.getAttribute('aria-pressed'),'true');
  }
  checkPanel('world');
  input('search','Japan');
  assert.equal($('choices').textContent.trim(),'일본');
  click('#choices button');
  assert.equal($('detail-market').value,'JPN');
  input('search','');
  click('.pm-pin[data-iso=ARG]');
  click('#seller-info summary');
  assert.ok($('seller-info').open);
  assert.match($('evidence').textContent,/품절/);
  assert.equal($('fx-analysis').hidden,true);
  click('.pm-pin[data-iso=HKG]');
  assert.match($('country').textContent,/정가/);
  $('show-hk').click();
  assert.match($('country').textContent,/189\.4/);
  assert.equal(all('.pm-pin[data-status=eligible]').length,9);
  click('#country .compare-link');
  checkPanel('compare');
  assert.equal($('right').selectedOptions[0].dataset.iso,'HKG');
  $('swap').click();
  click('[data-mode=regular]');
  assert.match($('vs-alert').textContent,/홍콩/);
  assert.equal($('right').selectedOptions[0].dataset.iso,'KOR');
  assert.notEqual($('left').selectedOptions[0].dataset.iso,'KOR');
  click('[data-mode=observed]');
  await go('ranking');
  assert.equal(all('.rank-row').length,9);
  assert.match($('home-price').textContent,/1,050/);
  $('both').click();
  assert.equal(all('.rank-row').length,6);
  assert.equal($('lead-country').textContent,w.document.querySelector('.rank-row .place').textContent);
  set('sort','gap');
  click('.rank-row[data-country=SGP]');
  assert.equal($('market').value,'SGP');
  assert.match($('country').textContent,/143\.9/);
  assert.match($('country').textContent,/7\.8/);
  $('csv').click();
  assert.equal(w.downloadName,'bibigo-20261017-observed-paired.csv');
  $('share').click();
  const shared = new URL(w.copied);
  assert.equal(shared.hash,'#country');
  const linked = await openPage(shared.search+shared.hash);
  assert.equal(linked.document.querySelector('#market').value,'SGP');
  assert.equal(linked.document.querySelectorAll('.rank-row').length,6);
  assert.ok(visible(linked.document.getElementById('country')));
  linked.close();
  const mapLink = await openPage('?country=HK&price=observed#world');
  assert.ok(visible(mapLink.document.getElementById('world')));
  assert.equal(mapLink.document.querySelector('#detail-market').value,'HKG');
  assert.equal(mapLink.document.querySelector('.pm-selected.pm-pin').dataset.iso,'HKG');
  mapLink.close();
  await go('sources');
  assert.ok($('rules').open && $('formula').open);
  assert.equal($('records').open,false);
  click('#records summary');
  assert.equal(all('#raw article').length,45);
  input('source-filter','홍콩');
  assert.equal(all('#raw article').filter(visible).length,1);
  input('source-filter','');
  assert.equal(all('#raw article').length,45);
  await go('ranking');
  assert.equal(all('.rank-row').length,6);
  assert.equal($('market').value,'SGP');
  click('[data-mode=regular]');
  assert.equal(all('.rank-row').length,5);
  assert.equal(all('.rank-row[data-country=CAN],.rank-row[data-country=AUS]').length,0);
  set('detail-market','THA');
  assert.equal($('market').value,'THA');
  assert.equal($('fx-analysis').hidden,true);
  $('all').click();
  click('#other summary');
  assert.equal(all('#refs [data-item]').length,17);
  for (const button of all('#refs [data-item]')) {
    button.click();
    assert.ok($('country').textContent.includes(button.querySelector('.ref-label').textContent.trim()));
    assert.match($('status').textContent,/참고/);
  }
  await go('compare');
  assert.equal($('right').value,all('#refs [data-item]').at(-1).dataset.item);
  set('right','attached-15');
  set('left','attached-18');
  assert.match($('duo').textContent,/치킨|Chicken/);
  set('left','attached-21');
  assert.equal(all('#right option[data-iso=IRL]:disabled').length,2);
  $('swap').click();
  assert.equal($('left').value,'attached-15');
  assert.equal($('right').value,'attached-21');
  await go('ranking');
  await go('compare');
  assert.equal($('left').value,'attached-15');
  assert.equal($('right').value,'attached-21');
  await go('ranking');
  click('[data-mode=observed]');
  assert.equal(all('.rank-row').length,9);
  await go('insight');
  const mobile = await openPage('#ranking',true);
  const sheet = mobile.document.getElementById('sheet');
  const receipt = mobile.document.getElementById('country');
  assert.equal(sheet.open,false);
  const selected = mobile.document.querySelector('.rank-row[data-country=ESP]');
  selected.focus();
  selected.click();
  await frame(mobile);
  assert.ok(sheet.open && sheet.contains(receipt),'Mobile country sheet did not open');
  assert.equal(mobile.document.activeElement.id,'sheet-close');
  assert.match(receipt.textContent,/2,804/);
  mobile.document.getElementById('sheet-close').click();
  await frame(mobile);
  assert.equal(sheet.open,false);
  assert.equal(mobile.document.activeElement,selected);
  assert.ok(mobile.document.getElementById('side').contains(receipt));
  mobile.document.querySelector('nav a[href="#world"]').click();
  const place=mobile.document.querySelector('#choices [data-country=FRA]');
  place.focus();
  place.click();
  assert.ok(sheet.open);
  mobile.document.getElementById('sheet-close').click();
  await frame(mobile);
  assert.equal(mobile.document.activeElement,place);
  place.click();
  receipt.querySelector('.compare-link').click();
  await frame(mobile);
  assert.equal(sheet.open,false);
  assert.equal(mobile.document.getElementById('right').selectedOptions[0].dataset.iso,'FRA');
  mobile.close();
  assert.deepEqual(issues,[]);
  w.close();
  console.log('PASS 5 panels, economics, exchange rate scenarios, desktop receipt, mobile sheet, 36 map choices, 45 source records, 17 alternatives, price modes, cohort filters, CSV, country links, comparison');
})().catch(e=>{console.error(e);process.exitCode=1});
