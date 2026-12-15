(() => {
  'use strict';

  // Points use the same projected coordinates as world_paths.json. Optional
  // second pairs move the hit target away from a crowded border or island.
  const europe = {
    NOR: [583, 68, 578, 62], SWE: [599, 71], FIN: [628, 62],
    IRL: [526, 94, 522, 94], GBR: [542, 95, 541, 89],
    DNK: [579, 84, 579, 81], NLD: [566, 98, 560, 79],
    BEL: [563, 103, 558, 99], FRA: [554, 115, 550, 118],
    ESP: [538, 134, 535, 136], DEU: [580, 101, 578, 100],
    CHE: [574, 114, 572, 124], ITA: [588, 128, 593, 138],
    AUT: [590, 111, 591, 117], CZE: [598, 105, 597, 99],
    POL: [609, 98, 619, 96], HUN: [610, 112, 611, 117],
    ROU: [626, 116, 633, 117], GRC: [619, 139, 618, 141]
  };
  const east = {
    KOR: [940, 146], JPN: [972, 146, 978, 145], TWN: [920, 185, 932, 182],
    HKG: [899, 189, 888, 175], SGP: [867, 254, 838, 256],
    MYS: [899, 249, 904, 249], THA: [858, 210, 843, 208],
    VNM: [880, 215, 883, 211], PHL: [924, 215, 940, 220], IDN: [886, 279]
  };
  const points = {
    ...europe, ...east,
    USA: [250, 141], CAN: [241, 80], CHL: [332, 364, 296, 369],
    ARG: [355, 365, 375, 367], ARE: [715, 184], AUS: [959, 334],
    NZL: [1075, 383, 1046, 396]
  };
  const views = [
    { label: '세계', box: [0, 0, 1100, 447], pins: points },
    { label: '유럽 확대', box: [508, 32, 148, 126], pins: europe },
    { label: '동아시아·동남아 확대', box: [813, 104, 193, 194], pins: east }
  ];
  const labels = {
    eligible: '비교 포함', other: '그 외 판매 관측', unavailable: '품절·재고 또는 출처 미확인',
    selected: '선택한 곳'
  };

  function html(parent, tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }

  function svg(parent, tag, attributes) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }

  function mount(container, paths, countries, onSelect) {
    container.replaceChildren();
    container.classList.add('price-map');
    const controls = html(container, 'div', 'pm-views');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', '지도 확대 영역');
    const stage = html(container, 'div', 'pm-stage');
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', '조사 국가 선택 지도');
    const land = svg(stage, 'svg', { 'aria-hidden': 'true', class: 'pm-land' });
    const legend = html(container, 'div', 'pm-legend');
    for (const [key, label] of Object.entries(labels)) {
      html(legend, 'span', 'pm-key pm-' + key, label);
    }
    const tip = html(stage, 'div', 'pm-tip');
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;

    const shapes = new Map();
    for (const path of paths) {
      const shape = svg(land, 'path', { d: path.d });
      shapes.set(path.iso, shape);
    }

    let view = views[0];
    let current;
    let hovered;
    const marks = [];
    function hideTip() {
      if (hovered) hovered.group.classList.remove('pm-hover');
      hovered = null;
      tip.hidden = true;
    }
    function showTip(mark) {
      hideTip();
      hovered = mark;
      mark.group.classList.add('pm-hover');
      tip.textContent = mark.name + ' · ' + labels[mark.status];
      tip.hidden = false;
      const x = mark.pin.offsetLeft;
      const y = mark.pin.offsetTop;
      tip.style.left = Math.max(0, Math.min(stage.clientWidth - tip.offsetWidth, x - tip.offsetWidth / 2)) + 'px';
      tip.style.top = (y > tip.offsetHeight + 12 ? y - tip.offsetHeight - 12 : y + 12) + 'px';
    }
    for (const country of countries) {
      const { iso, name } = country;
      if (!points[iso]) continue;
      const [x, y, px = x, py = y] = points[iso];
      const group = svg(land, 'g', { class: 'pm-area' });
      const shape = shapes.get(iso);
      if (shape) group.append(shape);
      if (px !== x || py !== y) {
        svg(group, 'line', { x1: x, y1: y, x2: px, y2: py });
        svg(group, 'circle', { cx: x, cy: y, r: 1.5 });
      }
      // The native button is the only keyboard stop for this country. It also
      // covers Hong Kong and Singapore, absent from the low-resolution paths.
      const pin = html(stage, 'button', 'pm-pin');
      pin.type = 'button';
      pin.dataset.iso = iso;
      if (europe[iso]) pin.classList.add('pm-europe');
      const mark = { ...country, px, py, pin, group };
      marks.push(mark);
      for (const target of [group, pin]) {
        target.addEventListener('pointerenter', e => {
          if (e.pointerType !== 'touch') showTip(mark);
        });
        target.addEventListener('pointerleave', hideTip);
        target.addEventListener('click', () => {
          hideTip();
          onSelect(iso);
        });
      }
      pin.addEventListener('focus', () => showTip(mark));
      pin.addEventListener('blur', hideTip);
      pin.addEventListener('keydown', e => {
        if (e.key === 'Escape') hideTip();
      });
    }

    function setView(next) {
      hideTip();
      view = next;
      const [left, top, width, height] = view.box;
      land.setAttribute('viewBox', view.box.join(' '));
      stage.style.aspectRatio = width + '/' + height;
      stage.classList.toggle('pm-zoom', view !== views[0]);
      for (const [i, button] of [...controls.children].entries()) {
        button.setAttribute('aria-pressed', String(view === views[i]));
      }
      for (const { iso, px, py, pin, group } of marks) {
        const visible = Boolean(view.pins[iso]);
        pin.hidden = !visible;
        group.classList.toggle('pm-inactive', !visible);
        pin.style.left = (px - left) / width * 100 + '%';
        pin.style.top = (py - top) / height * 100 + '%';
      }
    }
    for (const region of views) {
      const button = html(controls, 'button', 'pm-view', region.label);
      button.type = 'button';
      button.addEventListener('click', () => setView(region));
    }

    function update(selectedISO, eligibleISOs) {
      if (selectedISO !== current && !view.pins[selectedISO]) setView(views[0]);
      current = selectedISO;
      const eligible = new Set(eligibleISOs);
      for (const mark of marks) {
        const { iso, available, name, pin, group } = mark;
        const status = !available ? 'unavailable' : eligible.has(iso) ? 'eligible' : 'other';
        mark.status = status;
        for (const el of [pin, group]) {
          el.setAttribute('data-status', status);
          el.classList.toggle('pm-selected', iso === current);
        }
        pin.setAttribute('aria-label', name + ' · ' + labels[status]);
        pin.setAttribute('aria-pressed', String(iso === current));
      }
      if (hovered) showTip(hovered);
    }
    setView(view);
    update(null, []);
    return update;
  }

  window.PriceMap = { mount };
})();
