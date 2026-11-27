const $ = s => document.querySelector(s), NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
const fmt = n => n == null ? '-' : (Math.abs(n) < 100 && n % 1 ? +n.toFixed(1) : Math.round(n)).toLocaleString('ko-KR');

// 렌즈: 값 함수, 색 띠(6칸, 옅음 -> 진함), 구간 계산 방식
const LENSES = [
  { id: 'elm', name: '고도', unit: 'm (칸 평균)', v: h => h.elm, ramp: ['#e6e0cf', '#d6cba5', '#bfa876', '#9b7d4e', '#745636', '#4a3526'] },
  { id: 'pop', name: '인구', unit: '명 (추정)', v: h => h.pop, ramp: ['#efe3d6', '#e6c7ae', '#d79f80', '#bf7352', '#9a4a30', '#6b2a18'] },
  { id: 'univ', name: '대학', unit: '개 (이름 기준)', int: true, v: h => h.univ, ramp: ['#dfe2ea', '#bcc4d6', '#94a1c0', '#6a7ca3', '#455a85', '#2a3a63'], zero: true },
  { id: 'stn', name: '교통', unit: '개 (역)', int: true, v: h => h.stn, ramp: ['#dce6df', '#b7cfc0', '#8db4a0', '#5f9380', '#3b6e5e', '#214a3d'], zero: true },
  { id: 'mw', name: '전력', unit: 'MW (등록 용량)', v: h => h.mw, ramp: ['#efe6c8', '#e3d08f', '#cfb256', '#b08f2c', '#876b17', '#5c4809'], zero: true },
  { id: 'y20', name: '20대 비율', unit: '%', v: h => h.y20, ramp: ['#ece1e8', '#d9bfd0', '#c298b6', '#a56d95', '#7f476f', '#552a4a'] },
  { id: 'o60', name: '60세 이상 비율', unit: '%', v: h => h.o60, ramp: ['#e3e8dc', '#c9d4bc', '#a9bb98', '#82996f', '#5a7449', '#38502b'] },
];
const EMPTY = '#e7e1d3';
let D, S, hexes, lens = LENSES[0], sel = null, view = { cx: 0, cy: 0, w: 1 };
const svg = $('#svg');

async function init() {
  [D, S] = await Promise.all([fetch('data/hexes.json').then(r => r.json()), fetch('data/sigungu.json').then(r => r.json())]);
  hexes = D.hexes;
  const R = D.W / Math.sqrt(3) * 0.97;
  const pts = [...Array(6)].map((_, i) => { const a = Math.PI / 180 * (60 * i - 30); return [R * Math.cos(a), R * Math.sin(a)]; });
  for (const l of LENSES) { // 구간 경계: 0 제외 값의 분위수 5개 -> 6칸
    const vs = hexes.map(h => l.v(h)).filter(v => v != null && v > 0).sort((a, b) => a - b);
    l.cuts = l.int ? [2, 3, 4, 6, 9] : [...Array(5)].map((_, i) => vs[Math.floor(vs.length * (i + 1) / 6)]);
  }
  // 백분위: 고장 별칭용
  const TAGS = [['elm', '높은 땅 고장'], ['pop', '북적이는 고장'], ['univ', '배움터 고장'], ['stn', '길목 고장'], ['mw', '발전 고장']];
  for (const [k] of TAGS) {
    const vs = hexes.map(h => h[k]).sort((a, b) => a - b);
    hexes.forEach(h => { (h.pc ||= {})[k] = h[k] > 0 ? vs.filter(v => v < h[k]).length / vs.length : 0; });
  }
  hexes.forEach(h => { const [k, t] = TAGS.map(([k, t]) => [k, t]).sort((a, b) => h.pc[b[0]] - h.pc[a[0]])[0]; h.tag = h.pc[k] >= 0.9 ? t : '두루 평범한 고장'; });
  const bh = hexes.filter(h => h.sg !== '옹진군'), xs = bh.map(h => h.x), ys = bh.map(h => -h.y); // 서해5도는 범위 계산에서 제외
  home = { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max((Math.max(...xs) - Math.min(...xs) + 40), (Math.max(...ys) - Math.min(...ys) + 40) * svg.clientWidth / svg.clientHeight) };
  const g = el('g', {}, svg);
  hexes.forEach((h, i) => {
    const p = el('polygon', { class: 'hx', points: pts.map(([a, b]) => `${(h.x + a).toFixed(1)},${(-h.y + b).toFixed(1)}`).join(' '), 'data-i': i }, g);
    h.node = p;
  });
  Object.values(S.outline).forEach(d => el('path', { class: 'prov', d }, g));
  const L = [['서울', '서울', '종로구'], ['부산', '부산', '연제구'], ['대구', '대구', '중구'], ['인천', '인천', '남구'], ['광주', '광주', '서구'], ['대전', '대전', '서구'], ['울산', '울산', '남구'], ['세종', '세종', '세종시'], ['수원', '경기', '수원시팔달구'], ['청주', '충북', '청주시상당구'], ['천안', '충남', '천안시서북구'], ['전주', '전북', '전주시완산구'], ['창원', '경남', '창원시의창구'], ['제주', '제주', '제주시'], ['춘천', '강원', '춘천시'], ['강릉', '강원', '강릉시'], ['포항', '경북', '포항시남구']];
  L.forEach(([t, p, n]) => { const r = S.rows.find(r => r.광역 === p && r.이름 === n); if (r) { const e = el('text', { class: 'lab', x: r.x, y: -r.y, 'text-anchor': 'middle' }, g); e.textContent = t; } });
  $('#lenses').innerHTML = LENSES.map(l => `<button data-id="${l.id}">${l.name}</button>`).join('');
  $('#lenses').onclick = e => e.target.dataset.id && setLens(e.target.dataset.id);
  svg.onmousemove = e => { const i = e.target.dataset?.i; i == null ? $('#tip').style.display = 'none' : (tip(e, hexes[i]), show(hexes[i])); };
  svg.onmouseleave = () => { $('#tip').style.display = 'none'; show(sel); };
  svg.onclick = e => { if (moved) return; const i = e.target.dataset?.i; sel?.node.classList.remove('sel'); sel = i == null ? null : hexes[i]; sel?.node.classList.add('sel'); show(sel); };
  setupPanZoom();
  $('#go-all').onclick = () => setView(home);
  $('#go-daejeon').onclick = () => { const r = S.rows.find(r => r.광역 === '대전' && r.이름 === '서구'); setView({ cx: r.x + 5, cy: -r.y, w: 120 }); };
  setLens('elm'); setView(home); initExplorer();
  const q = new URLSearchParams(location.search); q.get('lens') && setLens(q.get('lens'));
  if (q.get('go') === 'daejeon') { $('#go-daejeon').click(); const h = hexes.filter(h => h.sp === '대전' && h.sg === '유성구').sort((a, b) => b.univ - a.univ)[0]; sel = h; h.node.classList.add('sel'); show(h); }
  $('#tabs').onclick = e => { const v = e.target.dataset.v; if (!v) return; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b === e.target)); $('#map-view').hidden = v !== 'map'; $('#exp-view').hidden = v !== 'exp'; if (v === 'exp') drawScatter(); };
  if (q.get('tab') === 'exp') $('#tabs button[data-v=exp]').click();
  window.__ready = true;
}
let home, moved = false;
function setLens(id) {
  lens = LENSES.find(l => l.id === id);
  document.querySelectorAll('#lenses button').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  for (const h of hexes) { const v = lens.v(h); h.node.style.fill = v == null || (v <= 0 && lens.zero !== false && id !== 'elm') ? EMPTY : lens.ramp[lens.cuts.filter(c => v >= c).length]; }
  const f = x => x >= 100 ? fmt(x) : (+x.toFixed(1)).toString();
  const c = lens.cuts, lab = lens.int ? ['1', '2', '3', '4~5', '6~8', '9 이상'] : [`~ ${f(c[0])}`, ...c.slice(0, 4).map((x, i) => `${f(x)} ~ ${f(c[i + 1])}`), `${f(c[4])} ~`];
  $('#legend').innerHTML = `<h2>${lens.name} <span style="font-weight:400">${lens.unit}</span></h2>` + (lens.zero ? `<div class="lg"><i style="background:${EMPTY}"></i>없음</div>` : '') + lab.map((t, i) => `<div class="lg"><i style="background:${lens.ramp[i]}"></i>${t}</div>`).join('');
}
function tip(e, h) { const t = $('#tip'), r = $('#stage').getBoundingClientRect(); t.style.display = 'block'; t.style.left = e.clientX - r.left + 12 + 'px'; t.style.top = e.clientY - r.top + 12 + 'px'; t.textContent = `${h.sp} ${h.sg} · ${lens.name} ${fmt(lens.v(h))}`; }
function show(h) {
  if (!h) { $('#panel').innerHTML = '<p class="hint">칸에 마우스를 올리거나 눌러 보세요.</p>'; return; }
  const row = S.rows.find(r => r.광역 === h.sp && r.이름 === h.sg), list = a => a.length ? a.join(', ') : '없음';
  $('#panel').innerHTML = `<h3>${h.sp} ${h.sg}</h3><div class="sub">칸 ${h.c},${h.r} · 육지 ${h.land}km²</div><span class="tag">${h.tag}</span>
  <dl><dt>인구(추정)</dt><dd>${fmt(h.pop)}명</dd><dt>밀도</dt><dd>${fmt(h.dens)}명/km²</dd><dt>20대 비율</dt><dd>${h.y20 ?? '-'}%</dd><dt>60세 이상</dt><dd>${h.o60 ?? '-'}%</dd>
  <dt>고도 평균/최고</dt><dd>${fmt(h.elm)} / ${fmt(h.elx)}m</dd><dt>대학</dt><dd>${h.univ}개</dd><dt>역</dt><dd>${h.stn}곳</dd><dt>전력 용량</dt><dd>${fmt(h.mw)}MW</dd><dt>그중 화력·원자력</dt><dd>${fmt(h.mwt)}MW</dd></dl>
  <div class="lm"><b>랜드마크 · 대학</b>${list(h.univn)}</div><div class="lm"><b>랜드마크 · 역</b>${list(h.stnn)}</div><div class="lm"><b>랜드마크 · 큰 발전소</b>${list(h.pwn)}</div>
  ${row ? `<div class="lm"><b>${h.sg} 전체 (도시 단위)</b>인구 ${fmt(row.인구)}명 · 대학 ${row.대학수} · 역 ${row.역수} · 60세 이상 ${row["60세이상비율"]}%</div>` : ''}`;
}
function setView(v) { view = { ...v }; svg.style.setProperty('--fs', Math.max(v.w / 90, 2.6) + 'px'); const b = svg.getBoundingClientRect(), k = b.height / b.width; svg.setAttribute('viewBox', `${v.cx - v.w / 2} ${v.cy - v.w * k / 2} ${v.w} ${v.w * k}`); }
function setupPanZoom() {
  let drag = null;
  svg.addEventListener('wheel', e => { e.preventDefault(); const b = svg.getBoundingClientRect(), k = b.height / b.width, f = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const mx = view.cx + ((e.clientX - b.left) / b.width - .5) * view.w, my = view.cy + ((e.clientY - b.top) / b.height - .5) * view.w * k;
    const w = Math.min(Math.max(view.w * f, 40), 900); setView({ cx: mx - (mx - view.cx) * w / view.w, cy: my - (my - view.cy) * w / view.w, w }); }, { passive: false });
  svg.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY, v: { ...view } }; moved = false; });
  addEventListener('mousemove', e => { if (!drag) return; const b = svg.getBoundingClientRect(), s = drag.v.w / b.width, dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; setView({ ...drag.v, cx: drag.v.cx - dx * s, cy: drag.v.cy - dy * s }); });
  addEventListener('mouseup', () => { drag = null; setTimeout(() => moved = false, 0); });
  addEventListener('resize', () => setView(view));
}
// ---- 탐색기
const COLS = ['인구', '밀도', '20대비율', '60세이상비율', '평균고도m', '대학수', '역수', '발전MW', '면적km2'];
let sortK = '인구';
function initExplorer() {
  const opt = d => COLS.map(c => `<option ${c === d ? 'selected' : ''}>${c}</option>`).join('');
  $('#xs').innerHTML = opt('20대비율'); $('#ys').innerHTML = opt('대학수');
  ['#xs', '#ys', '#logx', '#logy'].forEach(s => $(s).onchange = () => { drawScatter(); });
  drawScatter();
}
function drawScatter() {
  const X = $('#xs').value, Y = $('#ys').value, lx = $('#logx').checked, ly = $('#logy').checked, rows = S.rows.filter(r => r[X] != null && r[Y] != null);
  const tx = (v, l) => l ? Math.log10(v + 1) : v, xs = rows.map(r => tx(r[X], lx)), ys = rows.map(r => tx(r[Y], ly));
  const n = rows.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  const r = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / Math.sqrt(xs.reduce((a, x) => a + (x - mx) ** 2, 0) * ys.reduce((a, y) => a + (y - my) ** 2, 0));
  $('#corr').textContent = `시군구 ${n}곳 · 상관계수 r = ${r.toFixed(2)}`;
  // 표
  const sorted = [...S.rows].sort((a, b) => (b[sortK] ?? -1e9) - (a[sortK] ?? -1e9)), cols = ['이름', ...new Set([sortK, X, Y])];
  $('#tbl').innerHTML = `<table><tr>${['광역', ...cols].map(c => `<th data-k="${c}">${c}${c === sortK ? ' ▼' : ''}</th>`).join('')}</tr>` +
    sorted.map(r => `<tr class="${r.광역 === '대전' ? 'dj' : ''}"><td>${r.광역}</td>${cols.map(c => `<td>${typeof r[c] === 'number' ? fmt(r[c]) : r[c] ?? '-'}</td>`).join('')}</tr>`).join('') + '</table>';
  $('#tbl').onclick = e => { const k = e.target.dataset?.k; if (k && COLS.includes(k)) { sortK = k; drawScatter(); } };
  // 산점도
  const s = $('#sc'); s.innerHTML = ''; const b = s.getBoundingClientRect(), W = b.width || 600, H = b.height || 500, m = { l: 56, r: 16, t: 14, b: 40 };
  const ext = a => [Math.min(...a), Math.max(...a)], [x0, x1] = ext(xs), [y0, y1] = ext(ys);
  const px = v => m.l + (v - x0) / (x1 - x0 || 1) * (W - m.l - m.r), py = v => H - m.b - (v - y0) / (y1 - y0 || 1) * (H - m.t - m.b);
  const lbl = (v, l) => fmt(l ? 10 ** v - 1 : v < 10 ? +v.toFixed(1) : v);
  for (let i = 0; i <= 4; i++) {
    const vx = x0 + (x1 - x0) * i / 4, vy = y0 + (y1 - y0) * i / 4;
    el('line', { x1: px(vx), x2: px(vx), y1: m.t, y2: H - m.b, stroke: '#d8d0bf' }, s); el('line', { x1: m.l, x2: W - m.r, y1: py(vy), y2: py(vy), stroke: '#d8d0bf' }, s);
    el('text', { x: px(vx), y: H - m.b + 14, 'text-anchor': 'middle' }, s).textContent = lbl(vx, lx); el('text', { x: m.l - 6, y: py(vy) + 4, 'text-anchor': 'end' }, s).textContent = lbl(vy, ly);
  }
  el('text', { x: W / 2, y: H - 6, 'text-anchor': 'middle', style: 'fill:#262626;font-weight:600' }, s).textContent = X + (lx ? ' (로그)' : '');
  el('text', { x: 12, y: H / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${H / 2})`, style: 'fill:#262626;font-weight:600' }, s).textContent = Y + (ly ? ' (로그)' : '');
  rows.forEach((r, i) => { const dj = r.광역 === '대전', c = el('circle', { cx: px(xs[i]), cy: py(ys[i]), r: dj ? 6 : 3.5, fill: dj ? '#b0412e' : '#4a5a78', 'fill-opacity': dj ? 1 : .55, stroke: '#f4efe6' }, s); el('title', {}, c).textContent = `${r.광역} ${r.이름}: ${X} ${fmt(r[X])}, ${Y} ${fmt(r[Y])}`; });
  rows.filter(r => r.광역 === '대전').forEach(r => { const i = rows.indexOf(r); el('text', { x: px(xs[i]) + 8, y: py(ys[i]) + 4, style: 'fill:#b0412e;font-weight:600' }, s).textContent = r.이름; });
}
init();
