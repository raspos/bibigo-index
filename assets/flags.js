// Small, local marks for the 36 survey markets. Keep these decorative and
// always pair them with a visible country name. No shared SVG ids are needed.
(() => {
  'use strict';
  const white = '#fff';
  const rect = (fill, x=0, y=0, width=36, height=24) =>
    `<rect fill="${fill}" x="${x}" y="${y}" width="${width}" height="${height}"/>`;
  const circle = (fill, cx, cy, r) =>
    `<circle fill="${fill}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
  const group = (transform, content) => `<g transform="${transform}">${content}</g>`;
  const repeat = (count, draw) => Array.from({length:count}, (_,i) => draw(i)).join('');
  const round = n => +n.toFixed(2);
  const polar = (x,y,r,angle) => [round(x+r*Math.sin(angle)), round(y-r*Math.cos(angle))];
  function star(fill,x,y,r,points=5,inner=.395) {
    const shape = repeat(2*points,i =>
      (i===0?'M':'L')+polar(x,y,i%2?r*inner:r,i*Math.PI/points).join(' '));
    return path(fill,shape+'Z');
  }
  const horizontal = (a,b,c) => rect(b)+rect(a,0,0,36,8)+rect(c,0,16,36,8);
  const vertical = (a,b,c) => rect(b)+rect(a,0,0,12,24)+rect(c,24,0,12,24);
  const cross = (fill,size,x=12) =>
    rect(fill,0,12-size/2,36,size)+rect(fill,x-size/2,0,size,24);
  const crescent = (fill,ground,x,y,r) =>
    circle(fill,x,y,r)+circle(ground,x+1.9,y,r*.91);
  const union = rect('#012169') +
    path(white,'M0 0H4.4L36 21V24H31.6L0 3ZM36 0H31.6L0 21V24H4.4L36 3Z') +
    path('#c8102e','M0 0L18 12H15L0 2ZM36 24L18 12H21L36 22ZM36 0H33L15 12H18ZM0 24H3L21 12H18Z') +
    cross(white,8,18)+cross('#c8102e',4.8,18);
  const ensign = rect('#012169')+group('scale(.5)',union);
  const stars = [[27,4.7,1.8],[22.3,10.6,1.85],[31,9.2,1.55],[27,18.6,2.05]];

  // Read the three bars from the outside towards the centre. A set bit
  // denotes a split bar. Rotating around the centre keeps the four groups
  // aligned with the flag diagonals.
  function trigram(angle,mask) {
    return group('rotate('+angle+' 18 12) translate(7.5 12)',repeat(3,i => {
      const x = (i-1)*1.5-.5;
      return mask & (1<<i)
        ? rect('#121212',x,-3,1,2.62)+rect('#121212',x,.38,1,2.62)
        : rect('#121212',x,-3,1,6);
    }));
  }
  const korea = rect(white)+trigram(33.69,0)+trigram(146.31,5)+
    trigram(-33.69,2)+trigram(213.69,7)+
    group('rotate(33.69 18 12)',circle('#cd2e3a',18,12,6)+
      path('#0047a0','M12 12a3 3 0 0 0 6 0a3 3 0 0 1 6 0a6 6 0 0 1-12 0Z'));
  const hongKong = rect('#de2910')+repeat(5,i=>group('rotate('+i*72+' 18 12)',
    path(white,'M18 12C13.7 10.9 13.7 4.5 19.7 3.8C16.9 5.7 21.2 8.1 18.1 10.8Q17.5 11.4 18 12Z')+
    star('#de2910',17.3,7.45,1.05)+
    path('#de2910','M17.8 11.9Q15.7 10.1 17 8.45Q16.2 10.1 17.8 11.9Z')));
  const singapore = rect(white)+rect('#e71e36',0,0,36,12)+
    crescent(white,'#e71e36',7.6,6,4.55)+
    repeat(5,i=>star(white,...polar(10,6,2.57,i*2*Math.PI/5),1.03));
  const spain = rect('#aa151b')+rect('#f1bf00',0,6,36,12)+
    // Castles, stripes, pillars and crown reduced to a few solid shapes.
    path('#f5f1e4','M7.2 10.3h1v5h-1zM14 10.3h1v5h-1zM8.8 10.2h4.6v3.3q0 1.7-2.3 2.3-2.3-.6-2.3-2.3Z')+
    path('#a81926','M8.7 8.7l1.3-.6 1.1.4 1.1-.4 1.3.6-.6 1H9.3ZM8.9 10.3h2.2v2.4H8.9ZM11.1 12.7h2.2v1.2l-.8 1-1.4.5ZM6.9 11.8h1.6v.7H6.9ZM13.7 11.8h1.6v.7h-1.6Z')+
    path('#c6122f','M9.1 12.8h.5v1.8h-.5ZM10.2 12.8h.5v2.1h-.5ZM11.8 10.8h.9v1.4h-.9Z')+
    circle('#155597',11.1,12.7,.78)+circle('#bd2632',11.1,7.75,.47);
  const usa = rect(white)+repeat(7,i=>rect('#b31942',0,round(i*48/13),36,1.85))+
    rect('#0a3161',0,0,15.7,12.93)+
    path(white,repeat(9,row=>repeat(row%2?5:6,col=>
      'M'+round(1.3+col*2.62+row%2*1.31)+' '+round(1.31+row*1.29)+'l.48-.48.48.48-.48.48Z')));
  const flags = new Map(Object.entries({
    KOR:korea,
    JPN:rect(white)+circle('#bc002d',18,12,7.2),
    HKG:hongKong,
    TWN:rect('#fe0000')+rect('#000095',0,0,18,12)+
      star(white,9,6,4.6,12,.6)+circle('#000095',9,6,2.6)+circle(white,9,6,2.15),
    SGP:singapore,
    MYS:rect(white)+repeat(7,i=>rect('#cc0001',0,round(i*24/7),36,1.72))+
      rect('#010066',0,0,18,13.72)+crescent('#fc0','#010066',7.7,6.85,4.9)+
      star('#fc0',11.1,6.85,3.9,14,.55),
    VNM:rect('#da251d')+star('#ff0',18,12,7.2),
    THA:rect('#a51931')+rect('#f4f5f8',0,4,36,16)+rect('#2d2a4a',0,8,36,8),
    IDN:rect(white)+rect('#ce1126',0,0,36,12),
    PHL:rect('#0038a8')+rect('#ce1126',0,12,36,12)+path(white,'M0 0L18 12 0 24Z')+
      star('#f6b800',6.6,12,4.3,8,.57)+circle('#f6b800',6.6,12,2.25)+
      star('#f6b800',2.1,4,1.36)+star('#f6b800',2.1,20,1.36)+star('#f6b800',13.5,12,1.36),
    AUS:ensign+star(white,9,18,4.45,7,.46)+
      stars.map(([x,y,r])=>star(white,x,y,r,7,.46)).join('')+star(white,28.9,13.6,1.03),
    NZL:ensign+stars.map(([x,y,r])=>star(white,x,y,r+.66)+star('#cc142b',x,y,r)).join(''),
    USA:usa,
    CAN:rect('#e30013')+rect(white,8,0,20,24)+path('#e30013',
      'M18 3L20 7.1 22.1 6.1 21.3 11 23.9 8.7 24.4 10.3 26.9 9.8 26.1 12.5 27.3 13 22.2 16.4 22.7 18 18.4 17.4 18.5 21.2H17.5L17.6 17.4 13.3 18 13.8 16.4 8.7 13 9.9 12.5 9.1 9.8 11.6 10.3 12.1 8.7 14.7 11 13.9 6.1 16 7.1Z'),
    GBR:union,
    IRL:vertical('#169b62',white,'#ff883e'),
    DEU:horizontal('#111','#dd0000','#ffce00'),
    FRA:vertical('#002395',white,'#ed2939'),
    NLD:horizontal('#ae1c28',white,'#21468b'),
    BEL:vertical('#151515','#fdda24','#ef3340'),
    AUT:horizontal('#ed2939',white,'#ed2939'),
    CZE:rect(white)+rect('#d7141a',0,12,36,12)+path('#11457e','M0 0L18 12 0 24Z'),
    HUN:horizontal('#ce2939',white,'#477050'),
    ROU:vertical('#002b7f','#fcd116','#ce1126'),
    POL:rect(white)+rect('#dc143c',0,12,36,12),
    ESP:spain,
    ITA:vertical('#009246',white,'#ce2b37'),
    GRC:rect(white)+repeat(5,i=>rect('#0d5eaf',0,round(i*16/3),36,2.67))+
      rect('#0d5eaf',0,0,13.33,13.33)+rect(white,5.33,0,2.67,13.33)+rect(white,0,5.33,13.33,2.67),
    NOR:rect('#ba0c2f')+cross(white,6)+cross('#00205b',3),
    SWE:rect('#006aa7')+cross('#fecc02',4.8,13.5),
    CHE:rect('#e80000')+rect(white,15.7,4.5,4.6,15)+rect(white,10.5,9.7,15,4.6),
    DNK:rect('#c8102e')+cross(white,3.5),
    FIN:rect(white)+cross('#002f6c',6.5,13),
    ARE:horizontal('#00732f',white,'#101010')+rect('#ef3340',0,0,9,24),
    CHL:rect(white)+rect('#d52b1e',0,12,36,12)+rect('#0039a6',0,0,12,12)+star(white,6,6.25,3.75),
    ARG:horizontal('#74acdf',white,'#74acdf')+star('#c68611',18,12,3.56,16,.52)+circle('#f6b40e',18,12,1.76)
  }));
  const fallback = rect('#edf1f8')+
    path('#597097','M18 20Q12 13.5 12 10a6 6 0 0 1 12 0q0 3.5-6 10Z')+circle(white,18,10,2);
  window.marketFlag = iso3 =>
    '<svg class="market-flag" viewBox="0 0 36 24" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'+
    (flags.get(iso3) || fallback)+'</svg>';
})();
