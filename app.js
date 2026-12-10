// app.js — หน้าวิเคราะห์ (อ่านจาก view ในฐานข้อมูล · หน้าเว็บแค่แสดง) · หน้า: ภาพรวม · Creator · สินค้าที่ส่ง · สต็อก · เงินเข้า · อัปโหลด
// กฎที่ยกมาจากระบบต้นแบบ: ยอดเงินเต็มจำนวน ไม่มี ฿ · ⓘ ทุกตัวเลขบอกรวม / ไม่รวม · แถวรวมล่างสุด = ตัวเลขในแถบบน · สีเขียว / แดงใช้เมื่อหมายถึงดี / ไม่ดีเท่านั้น
const PAGES = [['today', 'ออเดอร์ที่ต้องส่ง'], ['overview', 'ภาพรวม'], ['creators', 'Creator'], ['products', 'สินค้าที่ส่ง'], ['items', 'รายละเอียดออเดอร์'], ['stock', 'สต็อก'], ['money', 'เงินเข้า'], ['upload', 'อัปโหลด']];
const fmt = v => (Math.round(+v || 0) || 0).toLocaleString('en-US');   // || 0 กัน "-0"
const fmt1 = v => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = t => `<span class="pr-i" data-tip="${esc(t.replace(/<br\s*\/?>/g, '\n').replace(/<\/?b>/g, ''))}" style="font-size:11px;color:var(--text3);font-weight:400;cursor:default;">ⓘ</span>`;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dTh = s => new Date(s + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
const days = (a, b) => { const out = []; for (let d = new Date(a + 'T00:00:00'); ymd(d) <= b; d.setDate(d.getDate() + 1)) out.push(ymd(d)); return out; };
const SRC_COLOR = { 'ร้าน · Live': '#E11D48', 'ร้าน · คลิป': '#0D9488', 'ร้าน · หน้าสินค้า': '#64748B', 'Creator · Live': '#FB7185', 'Creator · คลิป': '#2DD4BF', 'Creator · หน้าสินค้า': '#A78BFA' };
const srcColor = s => SRC_COLOR[s] || '#F59E0B';
let RANGE = { from: '', to: '' }, CHARTS = {};

function toggleTheme() { const on = document.body.classList.toggle('light-theme'); localStorage.setItem('theme', on ? 'light' : 'dark'); route(); }
if (localStorage.getItem('theme') !== 'dark') document.body.classList.add('light-theme');

// ===== ช่วงวันที่: ปุ่มเดียวบนแถบบน · กดแล้วมีช่วงลัด (ซ้าย) + ปฏิทิน 2 เดือน (ขวา) · ปีแสดงเป็น พ.ศ. =====
const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TH_ML = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const pDate = s => new Date(s + 'T00:00:00');
const dLong = s => { const d = pDate(s); return `${d.getDate()} ${TH_M[d.getMonth()]} ${d.getFullYear() + 543}`; };
const dFull = s => pDate(s).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
function rangeText(a, b) {
  const x = pDate(a), y = pDate(b);
  if (a === b) return dLong(a);
  if (x.getFullYear() !== y.getFullYear()) return `${dLong(a)} – ${dLong(b)}`;
  return x.getMonth() === y.getMonth() ? `${x.getDate()} – ${y.getDate()} ${TH_M[y.getMonth()]} ${y.getFullYear() + 543}` : `${x.getDate()} ${TH_M[x.getMonth()]} – ${y.getDate()} ${TH_M[y.getMonth()]} ${y.getFullYear() + 543}`;
}
function presets() {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), d = n.getDate(), D = (a, b, c) => ymd(new Date(a, b, c));
  return { 'วันนี้': [D(y, m, d), D(y, m, d)], 'เมื่อวาน': [D(y, m, d - 1), D(y, m, d - 1)], '7 วันล่าสุด': [D(y, m, d - 6), D(y, m, d)],
    '30 วันล่าสุด': [D(y, m, d - 29), D(y, m, d)], 'เดือนนี้': [D(y, m, 1), D(y, m, d)], 'เดือนก่อน': [D(y, m - 1, 1), D(y, m, 0)] };
}
const presetOf = (a, b) => { const p = presets(); return ['เดือนนี้', 'เดือนก่อน', ...Object.keys(p)].find(k => p[k][0] === a && p[k][1] === b) || ''; };   // ตรงหลายช่วง (เช่น 1–7 = เดือนนี้ = 7 วัน) ใช้ชื่อเดือนก่อน
const CAL_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
function drawRangeBtn() {
  const t = presetOf(RANGE.from, RANGE.to), b = document.getElementById('rpBtn');
  b.innerHTML = `${CAL_ICON}${t ? `<span class="rp-tag">${t}</span>` : ''}<span class="rp-txt">${rangeText(RANGE.from, RANGE.to)}</span><i class="rp-car"></i>`;
}
function setRange(a, b) { if (b < a) [a, b] = [b, a]; RANGE = { from: a, to: b }; drawRangeBtn(); route(); }
let RP = null;   // กล่องเลือกช่วงที่เปิดอยู่: { pop, a, b, hover, view }
function closeRP() { if (!RP) return; RP.pop.remove(); RP = null; document.getElementById('rpBtn').setAttribute('aria-expanded', 'false'); }
function monthHTML(y, m) {
  const lead = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), today = ymd(new Date());
  let cells = '<span></span>'.repeat(lead);
  for (let d = 1; d <= n; d++) { const s = ymd(new Date(y, m, d)); cells += `<button type="button" class="rp-d${s === today ? ' is-today' : ''}" data-d="${s}"${s > today ? ' disabled' : ''}>${d}</button>`; }
  return `<div class="rp-cal"><div class="rp-mh">${TH_ML[m]} ${y + 543}</div><div class="rp-wd">${TH_WD.map(w => `<span>${w}</span>`).join('')}</div><div class="rp-g">${cells}</div></div>`;
}
function paintRP() {
  const end = RP.b || (RP.hover && RP.hover >= RP.a ? RP.hover : null);
  RP.pop.querySelectorAll('.rp-d').forEach(c => { const d = c.dataset.d;
    c.classList.toggle('is-start', d === RP.a); c.classList.toggle('is-end', !!end && d === end); c.classList.toggle('in-range', !!end && d > RP.a && d < end); c.classList.toggle('is-span', !!end && end !== RP.a); });
  const p = presets(); RP.pop.querySelectorAll('[data-p]').forEach(x => x.setAttribute('aria-pressed', p[x.dataset.p][0] === RP.a && p[x.dataset.p][1] === RP.b));
  RP.pop.querySelector('.rp-sel').innerHTML = RP.b ? `<b>${rangeText(RP.a, RP.b)}</b> · ${fmt(days(RP.a, RP.b).length)} วัน` : `<b>${dLong(RP.a)}</b> – เลือกวันสุดท้าย`;
  RP.pop.querySelector('[data-act="ok"]').disabled = !RP.b;
}
function drawRP() {
  const v = RP.view, v2 = new Date(v.getFullYear(), v.getMonth() + 1, 1), n = new Date(), canNext = v2 < new Date(n.getFullYear(), n.getMonth(), 1);
  RP.pop.innerHTML = `<div class="rp-side">${Object.keys(presets()).map(k => `<button type="button" data-p="${k}">${k}</button>`).join('')}</div>
    <div class="rp-main"><div class="rp-nav"><button type="button" class="rp-arrow" data-nav="-1" aria-label="เดือนก่อน">‹</button><button type="button" class="rp-arrow" data-nav="1" aria-label="เดือนถัดไป"${canNext ? '' : ' disabled'}>›</button></div>
      <div class="rp-cals">${monthHTML(v.getFullYear(), v.getMonth())}${monthHTML(v2.getFullYear(), v2.getMonth())}</div>
      <div class="rp-foot"><span class="rp-sel"></span><button type="button" class="btn" data-act="cancel">ยกเลิก</button><button type="button" class="btn pri rp-go" data-act="ok"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>ค้นหา</button></div></div>`;
  paintRP();
  const r = document.getElementById('rpBtn').getBoundingClientRect(), w = RP.pop.offsetWidth;
  RP.pop.style.top = (r.bottom + 8) + 'px'; RP.pop.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
}
function openRP() {
  if (RP) return closeRP();
  const e = pDate(RANGE.to), pop = document.createElement('div');
  RP = { pop, a: RANGE.from, b: RANGE.to, hover: null, view: new Date(e.getFullYear(), e.getMonth() - 1, 1) };
  pop.className = 'rp-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'เลือกช่วงวันที่');
  document.body.appendChild(pop); document.getElementById('rpBtn').setAttribute('aria-expanded', 'true'); drawRP();
  pop.addEventListener('click', ev => {
    ev.stopPropagation();
    const p = ev.target.closest('[data-p]'); if (p) { [RP.a, RP.b] = presets()[p.dataset.p]; RP.hover = null; const e = pDate(RP.b); RP.view = new Date(e.getFullYear(), e.getMonth() - 1, 1); return drawRP(); }
    const nav = ev.target.closest('[data-nav]'); if (nav) { if (!nav.disabled) { RP.view = new Date(RP.view.getFullYear(), RP.view.getMonth() + +nav.dataset.nav, 1); drawRP(); } return; }
    const d = ev.target.closest('[data-d]');
    if (d && !d.disabled) { const x = d.dataset.d; if (RP.b || x < RP.a) { RP.a = x; RP.b = null; } else RP.b = x; RP.hover = null; return paintRP(); }   // กดวันแรก แล้วกดวันสุดท้าย (กดวันเดิมซ้ำ = วันเดียว)
    const act = ev.target.closest('[data-act]'); if (!act) return;
    if (act.dataset.act === 'ok' && RP.b) { const { a, b } = RP; closeRP(); setRange(a, b); } else if (act.dataset.act === 'cancel') closeRP();
  });
  pop.addEventListener('mouseover', ev => { if (!RP || RP.b) return; const c = ev.target.closest('[data-d]'); const h = c && !c.disabled ? c.dataset.d : null; if (h !== RP.hover) { RP.hover = h; paintRP(); } });
}
function initRange() {
  const box = document.getElementById('range');
  if (!document.getElementById('rpBtn')) box.innerHTML = '<button type="button" class="rp-btn" id="rpBtn" aria-haspopup="dialog" aria-expanded="false"></button>';
  document.getElementById('rpBtn').onclick = e => { e.stopPropagation(); openRP(); };
  document.addEventListener('click', e => { if (RP && !RP.pop.contains(e.target)) closeRP(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeRP(); if (e.key === 'Enter' && RP && RP.b) { e.preventDefault(); const { a, b } = RP; closeRP(); setRange(a, b); } });
  addEventListener('resize', closeRP);
  const [a, b] = presets()['เดือนนี้']; RANGE = { from: a, to: b }; drawRangeBtn();
}
const inRange = q => q.gte('d', RANGE.from).lte('d', RANGE.to);
function prevRange(r = RANGE) {
  const a = pDate(r.from), b = pDate(r.to);
  if (a.getDate() === 1) { const end = new Date(b.getFullYear(), b.getMonth(), 0), sameDay = new Date(b.getFullYear(), b.getMonth() - 1, b.getDate());
    const lastOfMonth = b.getDate() === new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
    return { from: ymd(new Date(a.getFullYear(), a.getMonth() - 1, 1)), to: ymd(lastOfMonth || sameDay > end ? end : sameDay) }; }
  const n = days(r.from, r.to).length; return { from: ymd(new Date(a.getFullYear(), a.getMonth(), a.getDate() - n)), to: ymd(new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1)) };
}
const cmpChip = (now, before, PR, f = fmt, neutral) => { if (!before) return ''; const g = (now - before) / before * 100, cls = neutral || Math.abs(g) < 0.5 ? '' : g > 0 ? 'up' : 'dn';
  return `<span class="ui-chip ${cls}" data-tip="${esc(`${rangeText(PR.from, PR.to)}: ${f(before)}`)}">${g > 0 ? '+' : ''}${g.toFixed(Math.abs(g) < 10 ? 1 : 0)}%</span>`; };
const growth = (now, before) => { if (!before) return now ? '<span class="ui-chip">ใหม่</span>' : dash; const g = (now - before) / before * 100; return `<span class="ui-chip ${Math.abs(g) < 0.5 ? '' : g > 0 ? 'up' : 'dn'}">${g > 0 ? '+' : ''}${g.toFixed(Math.abs(g) < 10 ? 1 : 0)}%</span>`; };
const metric = (label, value, sub, info) => `<div class="ui-metric is-static"><span class="ui-metric-l">${label}${info ? ' ' + tip(info) : ''}</span><span class="ui-metric-v" data-fit>${value}</span><span class="md">${sub || '&nbsp;'}</span></div>`;
const chart = (id, cfg) => { if (CHARTS[id]) CHARTS[id].destroy(); const el = document.getElementById(id); if (el) CHARTS[id] = new Chart(el, cfg); };
const css = v => getComputedStyle(document.body).getPropertyValue(v).trim();
const dash = '<span class="ui-muted">—</span>';
// ที่จำข้อมูล 2 ชั้น: หน่วยความจำ + ในเครื่อง (IndexedDB)
//   เปิดหน้า / เปิดเว็บใหม่ → ใช้ข้อมูลที่จำไว้ขึ้นทันที แล้วโหลดใหม่เบื้องหลัง ถ้าข้อมูลเปลี่ยนจึงวาดหน้าใหม่ (ไม่กระพริบ)
//   อัปไฟล์ / แก้สต็อก → ล้างที่จำทั้งหมด · ออกจากระบบ → ล้างที่จำในเครื่อง
const CACHE = new Map();
const IDB = (() => { let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('sales-cache', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }));
  return { get: k => run('readonly', s => s.get(k)).catch(() => undefined), set: (k, v) => run('readwrite', s => s.put(v, k)).catch(() => {}), clear: () => run('readwrite', s => s.clear()).catch(() => {}) }; })();
const ckey = (view, ranged, rng = RANGE) => view + (ranged ? '|' + rng.from + '|' + rng.to : '');
const pull = (k, view, ranged, rng) => DB.select(view, '*', ranged ? q => q.gte('d', rng.from).lte('d', rng.to) : undefined).then(d => { IDB.set(k, d); return d; });
function refresh(k, view, ranged, rng, oldP) {
  const m = CACHE.get(k); if (m) m.t = Date.now();
  Promise.all([pull(k, view, ranged, rng), oldP]).then(([d, old]) => { if (JSON.stringify(d) === JSON.stringify(old)) return; CACHE.set(k, { p: Promise.resolve(d), t: Date.now() }); redrawSoon(); }).catch(() => {});
}
function sel(view, ranged = true, range = RANGE) {
  const rng = { ...range }, k = ckey(view, ranged, rng), m = CACHE.get(k);
  if (m) { if (Date.now() - m.t > 600000) refresh(k, view, ranged, rng, m.p); return m.p; }   // เกิน 10 นาที: ใช้ของเดิมก่อน แล้วโหลดใหม่เบื้องหลัง
  const p = IDB.get(k).then(saved => { if (saved === undefined) return pull(k, view, ranged, rng); refresh(k, view, ranged, rng, Promise.resolve(saved)); return saved; });
  CACHE.set(k, { p, t: Date.now() }); p.catch(() => CACHE.delete(k)); return p;
}
function selFresh(view, ranged = true, range = RANGE) {   // ข้อมูลที่หลายคนกรอก (หน้าสต็อก): ดึงจากฐานข้อมูลทุกครั้งที่เปิด ไม่ใช้ของที่จำไว้
  const rng = { ...range }, k = ckey(view, ranged, rng), p = pull(k, view, ranged, rng);
  CACHE.set(k, { p, t: Date.now() }); p.catch(() => CACHE.delete(k)); return p;
}
function clearCache() { CACHE.clear(); IDB.clear(); }
let REDRAW_T = 0;
function redrawSoon() {   // ข้อมูลใหม่มาถึง → วาดหน้าปัจจุบันใหม่แบบเงียบ (ข้ามถ้ากำลังเปิดกล่อง / กรอกข้อมูลค้างอยู่)
  clearTimeout(REDRAW_T); REDRAW_T = setTimeout(() => { if (RP || document.querySelector('.drawer, .st-tbl tr.is-dirty, .ui-dlg-bg') || document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; route(true); }, 400);
}
// โหลดข้อมูลของหน้าอื่นรอไว้ (ช่วงวันที่เดียวกัน) ตอนเครื่องว่าง → สลับหน้าแล้วขึ้นทันที
const PAGE_VIEWS = { overview: ['v_sales_daily', 'v_basket_daily', 'v_item_sales_daily', 'v_status_daily'], creators: ['v_creator_daily', 'v_creator_status_daily'], products: ['v_ship_daily', 'v_ship_items_daily'], items: ['v_item_sales_daily', 'v_sales_daily'], money: ['v_settlement_daily'] };
const SHARED_VIEWS = ['v_item_names', 'v_stock', 'products'];
function prefetch() {
  const jobs = [...new Set(Object.values(PAGE_VIEWS).flat())].map(v => [v, true]).concat(SHARED_VIEWS.map(v => [v, false])).filter(([v, r]) => !CACHE.has(ckey(v, r)));
  const next = () => { const j = jobs.shift(); if (!j) return; sel(j[0], j[1]).catch(() => {}).finally(() => (window.requestIdleCallback || setTimeout)(next)); };
  setTimeout(next, 800);
}
// โครงหน้ารอโหลด (แทนข้อความ "กำลังโหลด…" ที่ทำให้หน้ากระพริบ)
const SKEL = `<section class="ui-metrics hero" aria-busy="true">${'<div class="ui-metric is-static"><span class="ui-skel sk-l"></span><span class="ui-skel sk-v"></span><span class="ui-skel sk-s"></span></div>'.repeat(4)}</section>
  <div class="grid2"><section class="panel"><div class="ui-skel sk-box"></div></section><section class="panel"><div class="ui-skel sk-box"></div></section></div>`;
function pinHeads() {
  const tb = document.querySelector('.topbar'), tbBottom = tb && getComputedStyle(tb).position === 'sticky' ? tb.getBoundingClientRect().bottom : 0;
  document.querySelectorAll('.content table.ui-table, .drawer table.ui-table').forEach(t => {
    const head = t.tHead; if (!head) return;
    const box = t.closest('.dr-body'), top = box ? box.getBoundingClientRect().top : tbBottom, r = t.getBoundingClientRect();
    const y = Math.max(0, Math.min(top - r.top, r.height - head.offsetHeight - (t.tFoot ? t.tFoot.offsetHeight : 0) - 40));
    const v = y > 0 ? `translateY(${y}px)` : ''; if (head.dataset.y === v) return; head.dataset.y = v;
    head.querySelectorAll('th').forEach(th => { th.style.transform = v; th.classList.toggle('is-pinned', y > 0); });
  });
}
let PIN_RAF = 0; const pinSoon = () => { if (!PIN_RAF) PIN_RAF = requestAnimationFrame(() => { PIN_RAF = 0; pinHeads(); }); };
addEventListener('scroll', pinSoon, true); addEventListener('resize', pinSoon);
function limitRows(root) {   // ตารางที่มี data-limit="n": แสดง n แถวแรก + ปุ่มแสดงทั้งหมด (แถวรวมด้านล่างรวมทุกแถวเสมอ)
  root.querySelectorAll('table[data-limit]:not([data-limited])').forEach(t => {
    t.dataset.limited = '1'; const n = +t.dataset.limit, extra = [...t.tBodies[0].rows].slice(n); if (!extra.length) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn more';
    const set = open => { extra.forEach(r => r.hidden = !open); b.textContent = open ? `ย่อเหลือ ${n} แถว` : `แสดงทั้งหมด ${fmt(n + extra.length)} แถว`; b.onclick = () => set(!open); };
    set(false); t.closest('.panel').querySelector('.panel-h').appendChild(b);
  });
}

// ===== ภาพรวม: ยอดขาย (เฉพาะส่งสำเร็จ) · ออเดอร์ · AOV · ยอดผ่าน Creator · รอส่งถึง + สถานะออเดอร์ + กราฟรายวัน + แหล่งที่มา + สินค้าขายดี =====
const SALE_INFO = 'นับเฉพาะออเดอร์ที่<b>ส่งสำเร็จ</b> (ลูกค้าได้รับของแล้ว)<br><b>ไม่รวม</b> กำลังส่ง / คืนสินค้า / ตีกลับ / ยกเลิก';
async function pageOverview(el) {
  const tok = ROUTE_TOK;
  const PR = prevRange(), [rows, B, I, N, STA, B0, I0, S0] = await Promise.all([sel('v_sales_daily'), sel('v_basket_daily'), sel('v_item_sales_daily'), sel('v_item_names', false), sel('v_status_daily'), sel('v_basket_daily', true, PR), sel('v_item_sales_daily', true, PR), sel('v_sales_daily', true, PR)]);
  if (stale(tok)) return;
  if (!rows.length && !STA.length) return el.innerHTML = '<div class="panel empty-note">ยังไม่มียอดขายในช่วงนี้ — อัปโหลดไฟล์คำสั่งซื้อที่หน้า "อัปโหลด"</div>';
  const T = rows.reduce((a, r) => ({ rev: a.rev + +r.revenue, ord: a.ord + +r.orders }), { rev: 0, ord: 0 });
  const bySrc = {}; rows.forEach(r => { const s = bySrc[r.source] = bySrc[r.source] || { rev: 0, ord: 0 }; s.rev += +r.revenue; s.ord += +r.orders; });
  const aff = Object.entries(bySrc).filter(([k]) => k.startsWith('Creator')).reduce((a, [, v]) => a + v.rev, 0);
  const T0 = S0.reduce((a, r) => ({ rev: a.rev + +r.revenue, ord: a.ord + +r.orders, aff: a.aff + (String(r.source).startsWith('Creator') ? +r.revenue : 0) }), { rev: 0, ord: 0, aff: 0 }), hasPrev = T0.rev > 0;
  const share0 = T0.rev ? T0.aff / T0.rev * 100 : 0, shareNow = T.rev ? aff / T.rev * 100 : 0, pts = shareNow - share0;
  const cmpInfo = hasPrev ? `<br>ป้าย = เทียบกับ ${rangeText(PR.from, PR.to)} (ชี้ที่ป้ายเพื่อดูค่าช่วงก่อน)` : '';
  const wait = STA.filter(r => r.state === 'กำลังส่ง').reduce((a, r) => ({ rev: a.rev + +r.revenue, ord: a.ord + +r.orders }), { rev: 0, ord: 0 });
  const srcs = Object.keys(bySrc).sort((a, b) => bySrc[b].rev - bySrc[a].rev), ds = days(RANGE.from, RANGE.to);
  el.innerHTML = `<section class="ui-metrics hero">
      ${metric('ยอดขาย', fmt(T.rev), `${cmpChip(T.rev, T0.rev, PR)} เฉลี่ย ${fmt(T.rev / ds.length)} / วัน`, 'ยอดสินค้าหลังส่วนลด <b>ไม่รวม</b>ค่าส่ง · นับตามวันที่สั่งซื้อ (เวลาไทย)<br>' + SALE_INFO + cmpInfo)}
      ${metric('ออเดอร์', fmt(T.ord), `${cmpChip(T.ord, T0.ord, PR)} ส่งสำเร็จ`, SALE_INFO + cmpInfo)}
      ${metric('AOV', fmt(T.ord ? T.rev / T.ord : 0), `${cmpChip(T.ord ? T.rev / T.ord : 0, T0.ord ? T0.rev / T0.ord : 0, PR)} ยอดขาย ÷ ออเดอร์`, 'ยอดขายเฉลี่ยต่อออเดอร์ที่ส่งสำเร็จ' + cmpInfo)}
      ${metric('ยอดผ่าน Creator', T.rev ? shareNow.toFixed(1) + '%' : '—', `${hasPrev ? `<span class="ui-chip" data-tip="${esc(`${rangeText(PR.from, PR.to)}: ${share0.toFixed(1)}%`)}">${pts > 0 ? '+' : ''}${pts.toFixed(1)} จุด</span> ` : ''}ยอด ${fmt(aff)}`, 'ยอดของออเดอร์ที่มี Creator (ไม่นับบัญชีร้านเอง) ÷ ยอดขาย' + (hasPrev ? `<br>ป้าย = เปลี่ยนกี่จุดจาก ${rangeText(PR.from, PR.to)} (ไม่ใช่ดี / ไม่ดี จึงเป็นสีเทา)` : ''))}
      ${metric('รอส่งถึงลูกค้า', fmt(wait.rev), `${fmt(wait.ord)} ออเดอร์ · ยังไม่นับในยอดขาย`, 'ออเดอร์ที่ยังอยู่ระหว่างส่ง จะนับเป็นยอดขายเมื่อส่งสำเร็จ (อัปไฟล์คำสั่งซื้อรอบถัดไป)')}
    </section>
    <section class="panel"><div class="panel-h"><h2>สถานะออเดอร์ ${tip('นับตามวันที่สั่งซื้อ ทุกออเดอร์รวมที่ยกเลิก<br>นับเป็นยอดขาย = ส่งสำเร็จเท่านั้น (ตรงกับยอดขาย / ออเดอร์ในแถบบน)<br>% = สัดส่วนของออเดอร์ทั้งหมด · ตีกลับเทียบกับพัสดุที่ส่งออกไปแล้ว')}</h2><span class="ui-muted">ออเดอร์ทั้งหมด ${statusTotal(STA)} (รวมยกเลิก)</span></div>${statusStrip(STA)}</section>
    <div class="grid2"><section class="panel"><div class="panel-h"><h2>ยอดขายรายวัน แยกแหล่งที่มา</h2></div><div style="height:280px;"><canvas id="cSales"></canvas></div></section>
    <section class="panel"><div class="panel-h"><h2>แหล่งที่มา ${tip('ช่องทางจากคอลัมน์ Order Channel ในไฟล์คำสั่งซื้อ (Live / คลิป / หน้าสินค้า)<br>ร้าน = ไม่มี Creator หรือเป็นบัญชีร้านเอง · Creator = มี Creator Handle')}</h2></div>
      <div class="wide"><table class="ui-table tbl" data-no-sort data-no-page><thead><tr><th class="l">แหล่ง</th><th class="num">ยอดขาย</th><th class="l">สัดส่วน</th><th class="num">ออเดอร์</th></tr></thead><tbody>
      ${srcs.map(s => { const x = bySrc[s], sh = x.rev / T.rev * 100; return `<tr><td class="l"><span class="src-dot" style="background:${srcColor(s)}"></span>${esc(s)}</td><td class="num">${fmt(x.rev)}</td><td class="l"><span class="bar"><b style="width:${sh.toFixed(1)}%;background:${srcColor(s)}"></b></span>${Math.round(sh)}%</td><td class="num">${fmt(x.ord)}</td></tr>`; }).join('')}
      </tbody><tfoot><tr><td class="l">รวม</td><td class="num">${fmt(T.rev)}</td><td class="l">100%</td><td class="num">${fmt(T.ord)}</td></tr></tfoot></table></div></section></div>
    <section class="panel" id="prodPanel"><div class="panel-h"><h2>สินค้าขายดี ${tip('ตะกร้า = สินค้าที่ลูกค้ากดซื้อ (Product Name)<br>สินค้าจริง = แตกชุดโปรเป็นสินค้าตามรหัส SKU · ยอดของชุดโปรแบ่งให้แต่ละสินค้าตาม RSP (ยังไม่มี RSP = หารเฉลี่ย)<br>' + SALE_INFO)}</h2>
      <span style="flex:1"></span><div class="ui-presets" id="prodTabs">${Object.entries(PROD_TABS).map(([k, n]) => `<button type="button" data-t="${k}" aria-pressed="${k === PROD_TAB}">${n}</button>`).join('')}</div></div>
      <div class="wide" id="prodBody"></div></section>`;
  const P = prodData(B, I, N, B0, I0, PR);
  const drawProd = () => { document.getElementById('prodBody').innerHTML = prodTable(P); document.querySelectorAll('#prodTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === PROD_TAB)); if (window.UI && UI.fit) UI.fit(); pinSoon(); };
  document.querySelectorAll('#prodTabs button').forEach(b => b.onclick = () => { PROD_TAB = b.dataset.t; drawProd(); });
  drawProd();
  chart('cSales', { type: 'bar', data: { labels: ds.map(dTh), datasets: srcs.map(s => ({ label: s, data: ds.map(d => rows.filter(r => r.d === d && r.source === s).reduce((a, r) => a + +r.revenue, 0)), backgroundColor: srcColor(s), borderColor: srcColor(s), borderWidth: 0, borderRadius: 3, stack: 's' })) },
    options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top', align: 'end', labels: { color: css('--text2'), boxWidth: 10, boxHeight: 10, padding: 14 } },
        tooltip: { uiShare: true, itemSort: (a, b) => b.parsed.y - a.parsed.y, filter: i => i.parsed.y > 0,
          callbacks: { title: it => dFull(ds[it[0].dataIndex]), label: c => `${c.dataset.label}: ${fmt(c.parsed.y)}`, footer: it => 'รวม: ' + fmt(it.reduce((a, i) => a + i.parsed.y, 0)) } } }, scales: { x: { stacked: true, ticks: { color: css('--text3'), maxRotation: 0, autoSkip: true, maxTicksLimit: 12 }, grid: { display: false } }, y: { stacked: true, ticks: { color: css('--text3') }, grid: { color: css('--grid') || 'rgba(0,0,0,.06)' } } } } });
}

// ===== สถานะออเดอร์: แถบสัดส่วน + ตัวเลขแต่ละสถานะ (นับตามวันที่สั่งซื้อ · รวมออเดอร์ที่ยกเลิก) =====
const ST = [['ส่งสำเร็จ', 'var(--good)', 'ok', 'ลูกค้าได้รับของแล้ว (เสร็จสมบูรณ์ / จัดส่งสำเร็จ) · นับเป็นยอดขาย'], ['กำลังส่ง', 'var(--blue)', 'wait', 'ยังไม่ถึงมือลูกค้า (ที่จะจัดส่ง / อยู่ระหว่างขนส่ง) · จะนับเป็นยอดขายเมื่อส่งสำเร็จ'],
  ['คืนสินค้า', 'var(--warn)', 'no', 'ลูกค้าขอคืนสินค้า / คืนเงินหลังได้รับของ'], ['ตีกลับ', 'var(--bad)', 'no', 'ระบบยกเลิกเพราะส่งไม่สำเร็จ (การจัดส่งพัสดุไม่สำเร็จ / พัสดุเสียหาย / สูญหาย)'],
  ['ยกเลิก', 'var(--text3)', 'no', 'ลูกค้าหรือร้านยกเลิกก่อนส่ง'], ['ไม่ชำระเงิน', 'color-mix(in srgb, var(--text3) 45%, transparent)', 'no', 'ระบบยกเลิกเพราะลูกค้าไม่ชำระเงินตามกำหนด']];
const ST_GROUPS = [['ok', 'นับเป็นยอดขาย', 'good', 1], ['wait', 'รอส่งถึง', 'wait', 1], ['no', 'ไม่นับเป็นยอดขาย', 'bad', 4]];
function statusStrip(rows, compact) {
  const by = {}; let all = 0; rows.forEach(r => { const x = by[r.state] = by[r.state] || { n: 0, rev: 0, why: {} }; x.n += +r.orders; x.rev += +r.revenue; all += +r.orders; if (r.reason) x.why[r.reason] = (x.why[r.reason] || 0) + +r.orders; });
  if (!all) return `<div class="ui-muted" style="padding:6px 0">ยังไม่มีออเดอร์ในช่วงนี้</div>`;
  const n = k => (by[k] || { n: 0 }).n, sent = n('ส่งสำเร็จ') + n('คืนสินค้า') + n('ตีกลับ'), pct = v => (all ? v / all * 100 : 0).toFixed(1) + '%';
  const item = ([k, c, , info]) => { const x = by[k] || { n: 0, rev: 0, why: {} }, why = Object.entries(x.why).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w, v]) => `${w} ${fmt(v)}`).join('<br>');
    return `<div class="st-item${x.n ? '' : ' is-zero'}"><span class="st-dot" style="background:${c}"></span><div><div class="st-name">${k} ${tip(info + (why && k !== 'ส่งสำเร็จ' ? '<br><br>เหตุผล:<br>' + why : ''))}</div>
      <div class="st-num"><b>${fmt(x.n)}</b><span>${pct(x.n)}</span></div><small>${k === 'ตีกลับ' && sent ? `${(x.n / sent * 100).toFixed(1)}% ของที่ส่งออกไป` : 'ยอด ' + fmt(x.rev)}</small></div></div>`; };
  return `<div class="st-bar">${ST.filter(([k]) => n(k)).map(([k, c]) => `<i style="flex:${n(k)};background:${c}" data-tip="${k} ${fmt(n(k))} ออเดอร์ (${pct(n(k))})"></i>`).join('')}</div>
    <div class="st-legend${compact ? ' compact' : ''}">${ST_GROUPS.map(([g, label, cls, span]) => `<span class="st-gl ${cls}" style="--span:${span}">${label}</span>`).join('')}${ST.map(item).join('')}</div>`;
}
const statusTotal = rows => fmt(rows.reduce((a, r) => a + +r.orders, 0));

// ===== สินค้าขายดี (ในหน้าภาพรวม): ตะกร้า / SKU / สินค้าจริง · รวมยอดจาก view รายวันของแต่ละแบบ =====
let PROD_TAB = 'basket';
const PROD_TABS = { basket: 'ตะกร้า', item: 'สินค้าจริง' };
function prodData(B, I, N, B0, I0, PR) {   // B / I = ช่วงที่เลือก · B0 / I0 = ช่วงก่อนหน้า (ไม่มี = ไม่แสดงคอลัมน์เทียบ)
  const P = { basket: {}, item: {}, names: Object.fromEntries(N.map(r => [r.item, r.name])), T: { rev: 0, itemRev: 0 }, prev: { basket: {}, item: {} }, PR, hasPrev: !!(B0 && B0.length) };
  B.forEach(r => { const x = P.basket[r.basket] = P.basket[r.basket] || { rev: 0, ord: 0 }; x.rev += +r.revenue; x.ord += +r.orders; P.T.rev += +r.revenue; });
  I.forEach(r => { const x = P.item[r.item] = P.item[r.item] || { rev: 0, ord: 0 }; x.rev += +r.amount; x.ord += +r.orders; P.T.itemRev += +r.amount; });
  (B0 || []).forEach(r => P.prev.basket[r.basket] = (P.prev.basket[r.basket] || 0) + +r.revenue);
  (I0 || []).forEach(r => P.prev.item[r.item] = (P.prev.item[r.item] || 0) + +r.amount);
  return P;
}
function prodTable(P, TAB = PROD_TAB) {
  const share = (v, t) => { const p = t ? v / t * 100 : 0; return `<span class="bar"><b style="width:${p.toFixed(1)}%"></b></span>${p > 0 && p < 1 ? '&lt;1' : Math.round(p)}%`; };
  const ordH = `<th class="num">ออเดอร์ ${tip('จำนวนออเดอร์ที่ซื้อรายการนี้<br>1 ออเดอร์ซื้อได้หลายรายการ แถวรวมจึงไม่รวมช่องนี้ (จำนวนออเดอร์จริงดูที่แถบบน)')}</th>`;
  const avgH = `<th class="num">เฉลี่ย / ออเดอร์ ${tip('ยอดขายของรายการนี้ ÷ ออเดอร์ที่ซื้อรายการนี้')}</th>`;
  const cmpH = P.hasPrev ? `<th class="num">เทียบช่วงก่อน ${tip(`ยอดขายเทียบกับ ${rangeText(P.PR.from, P.PR.to)}<br>เขียว = โต · แดง = ตก · ใหม่ = ช่วงก่อนไม่มียอด`)}</th>` : '';
  const row = (i, nameCell, x, tot, prev) => `<tr><td class="num ui-muted">${i + 1}</td><td class="l">${nameCell}</td><td class="num">${fmt(x.rev)}</td><td class="l">${share(x.rev, tot)}</td><td class="num">${fmt(x.ord)}</td><td class="num">${fmt(x.ord ? x.rev / x.ord : 0)}</td>${P.hasPrev ? `<td class="num">${growth(x.rev, prev)}</td>` : ''}</tr>`;
  const foot = (label, tot, prevTot) => `<td></td><td class="l">${label}</td><td class="num">${fmt(tot)}</td><td class="l">100%</td><td></td><td></td>${P.hasPrev ? `<td class="num">${growth(tot, prevTot)}</td>` : ''}`;
  const table = (head, body, f) => `<table class="ui-table tbl prod" data-no-sort data-no-page><thead><tr>${head}</tr></thead><tbody>${body}</tbody><tfoot><tr>${f}</tr></tfoot></table>`;
  const sum = o => Object.values(o).reduce((a, v) => a + v, 0);
  if (TAB === 'basket') { const L = Object.entries(P.basket).sort((a, b) => b[1].rev - a[1].rev);
    return L.length ? table(`<th class="num">#</th><th class="l">ตะกร้า</th><th class="num">ยอดขาย</th><th class="l">สัดส่วน</th>${ordH}${avgH}${cmpH}`,
      L.map(([n, x], i) => row(i, `<span class="pn ui-trunc">${esc(n)}</span>`, x, P.T.rev, P.prev.basket[n])).join(''), foot(`รวม ${fmt(L.length)} ตะกร้า`, P.T.rev, sum(P.prev.basket))) : '<div class="empty-note">ไม่มีสินค้าในช่วงนี้</div>'; }
  const L = Object.entries(P.item).sort((a, b) => b[1].rev - a[1].rev);
  return L.length ? table(`<th class="num">#</th><th class="l">สินค้าจริง</th><th class="num">ยอดขาย ${tip('ยอดที่แบ่งให้สินค้าแต่ละตัว (ชุดโปรแบ่งตาม RSP / หารเฉลี่ย) รวมกันเท่ายอดขาย')}</th><th class="l">สัดส่วน</th>${ordH}${avgH}${cmpH}`,
    L.map(([k, x], i) => row(i, P.names[k] && P.names[k] !== k ? `<span class="pn ui-trunc">${esc(P.names[k])}</span><small class="ui-code">${esc(k)}</small>` : `<span class="pn ui-code">${esc(k)}</span><small>ยังไม่มีชื่อ</small>`, x, P.T.itemRev, P.prev.item[k])).join(''),
    foot(`รวม ${fmt(L.length)} รายการ`, P.T.itemRev, sum(P.prev.item))) : '<div class="empty-note">ไม่มีสินค้าในช่วงนี้</div>';
}

// ===== Creator: ใครขายได้เท่าไร =====
async function pageCreators(el) {
  const tok = ROUTE_TOK;
  const [rows, CST] = await Promise.all([sel('v_creator_daily'), sel('v_creator_status_daily')]);
  if (stale(tok)) return;
  const stBy = {}; CST.forEach(r => { const x = stBy[r.creator] = stBy[r.creator] || {}; x[r.state] = (x[r.state] || 0) + +r.orders; });
  const okN = c => (stBy[c] || {})['ส่งสำเร็จ'] || 0, backN = c => (stBy[c] || {})['ตีกลับ'] || 0, sentN = c => okN(c) + backN(c) + ((stBy[c] || {})['คืนสินค้า'] || 0);
  const backCell = c => backN(c) ? `${fmt(backN(c))}<small>${(backN(c) / sentN(c) * 100).toFixed(1)}%</small>` : dash;
  const by = {}; rows.forEach(r => { const c = by[r.creator] = by[r.creator] || { rev: 0, ord: 0, com: 0, types: new Set() }; c.rev += +r.revenue; c.ord += +r.orders; c.com += +r.commission; if (r.content_type) c.types.add(r.content_type); });
  const list = Object.entries(by).sort((a, b) => b[1].rev - a[1].rev), T = list.reduce((a, [, c]) => ({ rev: a.rev + c.rev, ord: a.ord + c.ord, com: a.com + c.com }), { rev: 0, ord: 0, com: 0 });
  if (!list.length) return el.innerHTML = '<div class="panel empty-note">ยังไม่มีออเดอร์ผ่าน Creator ในช่วงนี้</div>';
  const TYPE_ORDER = ['Live', 'คลิป', 'หน้าสินค้า'], types = c => [...c.types].sort((a, b) => (TYPE_ORDER.indexOf(a) + 1 || 9) - (TYPE_ORDER.indexOf(b) + 1 || 9)).join(' · ');
  const comInfo = 'ค่าคอมจากรายงานรับเงิน นับเฉพาะออเดอร์ที่ TikTok โอนเงินแล้ว<br>— = ยังไม่มีข้อมูล (ยังไม่ได้อัปรายงานรับเงิน หรือยังไม่ถึงรอบโอน)';
  el.innerHTML = `<section class="ui-metrics hero">${metric('Creator ที่มียอด', fmt(list.length), 'คน', 'จำนวน Creator ที่มีออเดอร์ในช่วงนี้ (ไม่นับบัญชีร้านเอง)')}${metric('ยอดขายผ่าน Creator', fmt(T.rev), '', 'ยอดสินค้าหลังส่วนลด <b>ไม่รวม</b>ค่าส่ง<br>' + SALE_INFO)}${metric('ค่าคอม Creator', T.com ? fmt(T.com) : '—', T.com && T.rev ? (T.com / T.rev * 100).toFixed(1) + '% ของยอด' : '', comInfo)}${metric('ออเดอร์', fmt(T.ord), 'ส่งสำเร็จ', 'ออเดอร์ที่มี Creator<br>' + SALE_INFO)}${(() => { const b = list.reduce((a, [n]) => a + backN(n), 0), sn = list.reduce((a, [n]) => a + sentN(n), 0); return metric('ตีกลับ', fmt(b), sn ? (b / sn * 100).toFixed(1) + '% ของที่ส่งออกไป' : '', 'ออเดอร์ของ Creator ที่ระบบยกเลิกเพราะส่งไม่สำเร็จ<br>% = ตีกลับ ÷ (ส่งสำเร็จ + คืนสินค้า + ตีกลับ)'); })()}</section>
    <section class="panel"><div class="panel-h"><h2>Creator เรียงตามยอดขาย ${tip('กดที่แถวเพื่อดูสินค้า / โปรที่ Creator คนนั้นขาย และสถานะออเดอร์')}</h2></div><div class="wide"><table class="ui-table tbl cr-tbl" data-no-page data-limit="20"><thead><tr><th class="l">Creator</th><th class="l">ช่องทาง</th><th class="num">ยอดขาย</th><th class="num">สัดส่วน</th><th class="num">ออเดอร์ ${tip('ออเดอร์ที่ส่งสำเร็จ')}</th><th class="num">ตีกลับ ${tip('ออเดอร์ที่ส่งไม่สำเร็จ · % เทียบกับที่ส่งออกไป')}</th><th class="num">ค่าคอม ${tip(comInfo)}</th></tr></thead><tbody>
    ${list.map(([n, c]) => `<tr data-c="${esc(n)}" tabindex="0"><td class="l"><span class="cr-name">${esc(n)}</span></td><td class="l">${esc(types(c))}</td><td class="num">${fmt(c.rev)}</td><td class="num">${(c.rev / T.rev * 100).toFixed(1)}%</td><td class="num">${fmt(c.ord)}</td><td class="num">${backCell(n)}</td><td class="num">${c.com ? fmt(c.com) : dash}</td></tr>`).join('')}
    </tbody><tfoot><tr><td class="l">รวม ${fmt(list.length)} คน</td><td></td><td class="num">${fmt(T.rev)}</td><td class="num">100%</td><td class="num">${fmt(T.ord)}</td><td class="num">${fmt(list.reduce((a, [n]) => a + backN(n), 0))}</td><td class="num">${T.com ? fmt(T.com) : dash}</td></tr></tfoot></table></div></section>`;
  el.querySelectorAll('.cr-tbl tbody tr').forEach(tr => { const go = () => openCreator(tr.dataset.c, by[tr.dataset.c], types(by[tr.dataset.c]), CST.filter(r => r.creator === tr.dataset.c)); tr.onclick = go; tr.onkeydown = e => { if (e.key === 'Enter') go(); }; });
}

// ===== กล่องรายละเอียด Creator: ตัวเลขสรุป + สถานะออเดอร์ + สินค้า / โปรที่ขาย (ตะกร้า / สินค้าจริง) =====
let DR_TAB = 'basket';
function closeCreator() { document.querySelectorAll('.dr-bg, .drawer').forEach(e => e.remove()); document.removeEventListener('keydown', drKey); }
function drKey(e) { if (e.key === 'Escape') closeCreator(); }
const crSel = (view, name) => { const k = 'cr|' + view + '|' + name + '|' + RANGE.from + '|' + RANGE.to; if (!CACHE.has(k)) { const p = DB.select(view, '*', q => inRange(q).eq('creator', name)); CACHE.set(k, { t: Date.now(), p }); p.catch(() => CACHE.delete(k)); } return CACHE.get(k).p; };
async function openCreator(name, c, typesText, stRows) {
  closeCreator();
  const bg = document.createElement('div'), dr = document.createElement('aside'); bg.className = 'dr-bg'; dr.className = 'drawer'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-label', 'รายละเอียด ' + name);
  dr.innerHTML = `<div class="dr-h"><div><div class="dr-t">${esc(name)}</div><div class="ui-muted">${esc(typesText)} · ${rangeText(RANGE.from, RANGE.to)}</div></div><button type="button" class="dr-x" aria-label="ปิด">✕</button></div><div class="dr-body">${SKEL}</div>`;
  document.body.append(bg, dr); requestAnimationFrame(() => { bg.classList.add('on'); dr.classList.add('on'); });
  bg.onclick = closeCreator; dr.querySelector('.dr-x').onclick = closeCreator; document.addEventListener('keydown', drKey);
  let R, OI, N; try { [R, OI, N] = await Promise.all([crSel('v_creator_sku_daily', name), crSel('v_order_items', name), sel('v_item_names', false)]); } catch (e) { dr.querySelector('.dr-body').innerHTML = `<div class="panel empty-note" style="color:var(--bad)">โหลดไม่สำเร็จ: ${esc(e.message)}</div>`; return; }
  if (!dr.isConnected) return;
  const B = Object.values(R.reduce((m, r) => { const x = m[r.basket] = m[r.basket] || { basket: r.basket, revenue: 0, orders: 0 }; x.revenue += +r.revenue; x.orders += +r.orders; return m; }, {}));
  const I = Object.values(OI.reduce((m, r) => { const x = m[r.item] = m[r.item] || { item: r.item, amount: 0, ids: new Set() }; x.amount += +r.amount; x.ids.add(r.order_id); return m; }, {})).map(x => ({ item: x.item, amount: x.amount, orders: x.ids.size }));
  const P = prodData(B, I, N), st = stRows.reduce((m, r) => (m[r.state] = (m[r.state] || 0) + +r.orders, m), {}), sent = (st['ส่งสำเร็จ'] || 0) + (st['คืนสินค้า'] || 0) + (st['ตีกลับ'] || 0);
  const body = dr.querySelector('.dr-body');
  body.innerHTML = `<section class="ui-metrics hero">${metric('ยอดขาย', fmt(c.rev), '', 'ยอดสินค้าหลังส่วนลด <b>ไม่รวม</b>ค่าส่ง<br>' + SALE_INFO)}${metric('ออเดอร์', fmt(c.ord), 'ส่งสำเร็จ', SALE_INFO)}
      ${metric('ตีกลับ', fmt(st['ตีกลับ'] || 0), sent ? ((st['ตีกลับ'] || 0) / sent * 100).toFixed(1) + '% ของที่ส่งออกไป' : '', 'ตีกลับ ÷ (ส่งสำเร็จ + คืนสินค้า + ตีกลับ)')}${metric('ค่าคอม', c.com ? fmt(c.com) : '—', c.com && c.rev ? (c.com / c.rev * 100).toFixed(1) + '% ของยอด' : '', 'ค่าคอมจากรายงานรับเงิน นับเฉพาะออเดอร์ที่ TikTok โอนเงินแล้ว')}</section>
    <section class="panel"><div class="panel-h"><h2>สถานะออเดอร์</h2><span class="ui-muted">ทั้งหมด ${statusTotal(stRows)} ออเดอร์</span></div>${statusStrip(stRows, true)}</section>
    <section class="panel" id="drProd"><div class="panel-h"><h2>สินค้า / โปรที่ขาย</h2><span style="flex:1"></span><div class="ui-presets" id="drTabs"><button type="button" data-t="basket">ตะกร้า</button><button type="button" data-t="item">สินค้าจริง</button></div></div><div class="wide" id="drBody"></div></section>`;
  const draw = () => { body.querySelector('#drBody').innerHTML = prodTable(P, DR_TAB); body.querySelectorAll('#drTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === DR_TAB)); if (window.UI && UI.fit) UI.fit(); pinSoon(); };
  body.querySelectorAll('#drTabs button').forEach(b => b.onclick = () => { DR_TAB = b.dataset.t; draw(); }); draw();
}

// ===== สินค้าที่ส่ง: ของที่ออกจากคลังจริง (แตกชุดโปรเป็นชิ้น) นับตามวันที่ส่ง · กราฟรายวัน + ตารางสินค้า × วัน (สีเข้ม = ส่งเยอะ) =====
const TH_WD1 = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
async function pageProducts(el) {
  const tok = ROUTE_TOK;
  const [D, R, N] = await Promise.all([sel('v_ship_daily'), sel('v_ship_items_daily'), sel('v_item_names', false)]), ds = days(RANGE.from, RANGE.to);
  if (stale(tok)) return;
  if (!D.length) return el.innerHTML = '<div class="panel empty-note">ยังไม่มีสินค้าที่ส่งในช่วงนี้</div>';
  const names = Object.fromEntries(N.map(r => [r.item, r.name])), dayOf = Object.fromEntries(D.map(r => [r.d, r]));
  const T = D.reduce((a, r) => ({ pcs: a.pcs + +r.pcs, ord: a.ord + +r.orders }), { pcs: 0, ord: 0 }), busy = [...D].sort((a, b) => b.pcs - a.pcs)[0];
  const by = {}; R.forEach(r => { const x = by[r.item] = by[r.item] || { q: {}, t: 0 }; x.q[r.d] = (x.q[r.d] || 0) + +r.pcs; x.t += +r.pcs; });
  const L = Object.entries(by).sort((a, b) => b[1].t - a[1].t), top = L[0], nm = k => names[k] && names[k] !== k ? names[k] : k;
  const heat = (v, max) => v ? ` style="--h:${Math.max(.12, v / max).toFixed(2)}"` : '';
  el.innerHTML = `<section class="ui-metrics hero">${metric('ชิ้นที่ส่ง', fmt(T.pcs), `${ds.length} วัน · เฉลี่ย ${fmt1(T.pcs / ds.length)} / วัน`, 'ชิ้นจริงที่ออกจากคลัง (แตกชุดโปรเป็นชิ้น) นับตามวันที่ส่ง (Shipped Time)<br><b>ไม่รวม</b>ออเดอร์ที่ยกเลิก (รวมที่กำลังส่ง)')}
      ${metric('ออเดอร์ที่ส่ง', fmt(T.ord), `เฉลี่ย ${fmt1(T.ord / ds.length)} / วัน`, 'จำนวนออเดอร์ (พัสดุ) ที่ส่งออกในช่วงนี้')}
      ${metric('วันที่ส่งมากสุด', busy ? dTh(busy.d) : '—', busy ? `${fmt(busy.pcs)} ชิ้น · ${fmt(busy.orders)} ออเดอร์` : '', 'วันที่ส่งของออกมากที่สุดในช่วงนี้')}
      ${metric('ส่งมากสุด', top ? fmt(top[1].t) + ' ชิ้น' : '—', top ? `<span class="ui-trunc">${esc(nm(top[0]))}</span>` : '', 'สินค้าจริงที่ส่งออกมากที่สุดในช่วงนี้')}</section>
    <section class="panel"><div class="panel-h"><h2>ส่งออกรายวัน ${tip('แท่ง = ชิ้นที่ส่ง · ชี้ที่แท่งเพื่อดูจำนวนออเดอร์ของวันนั้น')}</h2></div><div style="height:220px;"><canvas id="cShip"></canvas></div></section>
    <section class="panel"><div class="panel-h"><h2>สินค้าที่ส่งรายวัน (ชิ้น) ${tip('แถว = สินค้าจริง · คอลัมน์ = วันที่ส่ง<br>สีเข้ม = วันที่สินค้านั้นส่งเยอะเมื่อเทียบกับวันอื่นของสินค้าเดียวกัน<br>เลื่อนซ้ายขวาได้ ชื่อสินค้าจะค้างอยู่ด้านซ้าย')}</h2></div><div class="wide ship-wrap"><table class="ui-table tbl ship-tbl" data-no-sort data-no-page>
      <thead><tr><th class="l stick">สินค้า</th><th class="num tot">รวม</th>${ds.map(d => { const w = pDate(d).getDay(); return `<th class="num dcol${w === 0 ? ' sun' : ''}"><small>${TH_WD1[w]}</small>${pDate(d).getDate()}</th>`; }).join('')}</tr></thead><tbody>
      ${L.map(([k, x]) => { const max = Math.max(...Object.values(x.q)); return `<tr><td class="l stick"><span class="pn ui-trunc">${esc(nm(k))}</span><small class="ui-code">${esc(k)}</small></td><td class="num tot"><b>${fmt(x.t)}</b></td>${ds.map(d => `<td class="num hc"${heat(x.q[d], max)}>${x.q[d] ? fmt(x.q[d]) : ''}</td>`).join('')}</tr>`; }).join('')}
      </tbody><tfoot><tr><td class="l stick">รวม ${fmt(L.length)} รายการ</td><td class="num tot">${fmt(T.pcs)}</td>${ds.map(d => `<td class="num">${dayOf[d] ? fmt(dayOf[d].pcs) : ''}</td>`).join('')}</tr></tfoot></table></div></section>`;
  chart('cShip', { type: 'bar', data: { labels: ds.map(dTh), datasets: [{ label: 'ชิ้นที่ส่ง', data: ds.map(d => dayOf[d] ? +dayOf[d].pcs : 0), backgroundColor: css('--accent'), borderRadius: 3, maxBarThickness: 26 }] },
    options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false },
      tooltip: { callbacks: { title: it => dFull(ds[it[0].dataIndex]), label: c => `ชิ้นที่ส่ง: ${fmt(c.parsed.y)}`, footer: it => { const r = dayOf[ds[it[0].dataIndex]]; return r ? 'ออเดอร์: ' + fmt(r.orders) : ''; } } } },
      scales: { x: { ticks: { color: css('--text3'), maxRotation: 0, autoSkip: true, maxTicksLimit: 16 }, grid: { display: false } }, y: { ticks: { color: css('--text3') }, grid: { color: css('--grid') || 'rgba(0,0,0,.06)' } } } } });
}

// ===== รายละเอียดออเดอร์ (แตกออเดอร์): แต่ละบรรทัดของออเดอร์ → สินค้าจริง + ยอดต่อชิ้น (แบ่งตาม RSP / หารเฉลี่ย) · รวมกลับ = ยอดเดิมทุกสตางค์ · ดาวน์โหลด Excel =====
const fmt2 = v => (+v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const METHOD = { 'ไม่ต้องแบ่ง': '', 'ตาม RSP': 'good', 'หารเฉลี่ย': 'warn' };
const SALE_STATES = ['ส่งสำเร็จ'];
let IT = { page: 0, q: '', tab: 'basket', st: 'all' };   // st = กรองสถานะในรายการออเดอร์ ('all' = ทุกสถานะ)
// สถานะออเดอร์ (ตาม SQL 06) · ลำดับปุ่มกรอง + สีป้าย
const ORDER_STATES = [['ส่งสำเร็จ', 'ok'], ['กำลังส่ง', 'go'], ['ยกเลิก', 'mute'], ['ตีกลับ', 'bad'], ['คืนสินค้า', 'warn'], ['ไม่ชำระเงิน', 'mute']];
const ST_INFO = { 'ส่งสำเร็จ': 'ลูกค้าได้รับของแล้ว (Completed / Delivered)<br>= ยอดขาย ตัวเดียวกับการ์ดยอดขายด้านบน', 'กำลังส่ง': 'ยังไม่ถึงลูกค้า: รอจัดส่ง / รอขนส่งเข้ารับ / อยู่ระหว่างขนส่ง<br>ส่งถึงแล้วจะย้ายไป "ส่งสำเร็จ" เมื่ออัปไฟล์ใหม่',
  'ยกเลิก': 'ยกเลิกโดยลูกค้า / ร้าน / ระบบ (ไม่ใช่ตีกลับ หรือไม่ชำระเงิน)', 'ตีกลับ': 'ยกเลิกเพราะจัดส่งไม่สำเร็จ / พัสดุเสียหาย / สูญหาย<br>(Cancel Reason ในไฟล์)', 'คืนสินค้า': 'ลูกค้าขอคืนสินค้า / คืนเงิน (Return / Refund)', 'ไม่ชำระเงิน': 'ลูกค้าไม่ชำระเงินภายในเวลาที่กำหนด' };
const stBadge = (st, reason) => { const c = (ORDER_STATES.find(x => x[0] === st) || [, 'mute'])[1]; return `<span class="st-b st-${c}${reason ? ' has-tip' : ''}"${reason ? ` data-tip="${esc('เหตุผล: ' + reason)}"` : ''}>${esc(st || '—')}</span>`; };
const IT_PER = 20;
async function pageItems(el) {
  const tok = ROUTE_TOK;
  const [S, T, N, PR, BM, SC] = await Promise.all([sel('v_item_sales_daily'), sel('v_sales_daily'), sel('v_item_names', false), sel('products', false), sel('v_basket_money_daily'), sel('v_order_state_daily').catch(() => [])]);
  if (stale(tok)) return;
  if (!T.length) return el.innerHTML = '<div class="panel empty-note">ยังไม่มียอดขายในช่วงนี้</div>';
  const names = Object.fromEntries(N.map(r => [r.item, r.name])), rsp = Object.fromEntries(PR.filter(r => +r.rsp > 0).map(r => [r.sku, +r.rsp]));
  const by = {}; S.forEach(r => { const x = by[r.item] = by[r.item] || { pcs: 0, amt: 0, avg: 0, byRsp: 0 }; x.pcs += +r.pcs; x.amt += +r.amount; x.avg += +r.pcs_avg; x.byRsp += +r.pcs_rsp; });
  const L = Object.entries(by).sort((a, b) => b[1].amt - a[1].amt), A = L.reduce((a, [, x]) => ({ pcs: a.pcs + x.pcs, amt: a.amt + x.amt, avg: a.avg + x.avg, byRsp: a.byRsp + x.byRsp }), { pcs: 0, amt: 0, avg: 0, byRsp: 0 });
  const rev = T.reduce((a, r) => a + +r.revenue, 0), ord = T.reduce((a, r) => a + +r.orders, 0), same = Math.abs(rev - A.amt) < 0.005;
  // เงินที่ได้รับจริงต่อตะกร้า (ออเดอร์ที่สั่งในช่วงนี้)
  const K = ['sales', 'sales_settled', 'sales_pending', 'received', 'subtotal', 'fees', 'commission', 'refund', 'orders', 'orders_pending', 'orders_other'];
  const bm = {}; BM.forEach(r => { const x = bm[r.basket] = bm[r.basket] || Object.fromEntries(K.map(k => [k, 0])); K.forEach(k => x[k] += +r[k] || 0); });
  const BL = Object.entries(bm).filter(([, x]) => x.sales || x.received).sort((a, b) => b[1].sales - a[1].sales), M = Object.fromEntries(K.map(k => [k, BL.reduce((a, [, x]) => a + x[k], 0)]));
  M.orders = ord;   // แถวรวม: ออเดอร์ที่มีหลายตะกร้านับครั้งเดียว (เท่าการ์ดยอดขาย / หน้าภาพรวม)
  const moneyTip = x => moneyLines(x) + (x.orders_other ? `\n(รวมออเดอร์คืนสินค้า / ตีกลับ ${fmt(x.orders_other)} ออเดอร์)` : '');
  const wayTip = x => [x.pcs - x.avg - x.byRsp ? `ขายเดี่ยว ไม่ต้องแบ่ง ${fmt(x.pcs - x.avg - x.byRsp)} ชิ้น` : '', x.byRsp ? `อยู่ในชุดโปร แบ่งตาม RSP ${fmt(x.byRsp)} ชิ้น` : '', x.avg ? `อยู่ในชุดโปร หารเฉลี่ย ${fmt(x.avg)} ชิ้น (ยังไม่มี RSP ครบในชุด)` : ''].filter(Boolean).join('\n');
  const RECV_INFO = 'เงินที่ TikTok โอนเข้าจริงตามรายงานรับเงิน หักค่าธรรมเนียม / ค่าคอม Creator / คืนเงินลูกค้าแล้ว<br>รวมทุกออเดอร์ที่สั่งในช่วงนี้ รวมออเดอร์คืนสินค้า / ตีกลับ (มักติดลบ) = เงินที่ร้านได้จริง<br>ออเดอร์ที่มีหลายตะกร้า แบ่งเงินตามสัดส่วนยอดขายของแต่ละตะกร้า';
  pageActs().innerHTML = same ? '' : `<span class="ui-badge bad it-chk" data-tip="${esc(`แยกเป็นรายชิ้นแล้วรวมกลับ ${fmt2(A.amt)}\nยอดขาย ${fmt2(rev)}\nไม่ตรงกัน กรุณาแจ้งผู้ดูแลระบบ`)}">! รวมกลับไม่ตรงกับยอดขาย</span>`;
  // ปุ่มกรองสถานะ (นับออเดอร์ในช่วงวันที่) · แสดงเฉพาะสถานะที่มี (ทั้งหมด / ส่งสำเร็จ แสดงเสมอ)
  const stCnt = {}; SC.forEach(r => { stCnt[r.state] = (stCnt[r.state] || 0) + +r.orders; });
  const stAll = Object.values(stCnt).reduce((a, b) => a + b, 0);
  if (IT.st !== 'all' && !stCnt[IT.st]) IT.st = 'all';
  const stBtns = [['all', 'ทั้งหมด', stAll], ...ORDER_STATES.map(([k]) => [k, k, stCnt[k] || 0]).filter(([k, , n]) => n || k === 'ส่งสำเร็จ')]
    .map(([k, t, n]) => `<button type="button" data-s="${esc(k)}" aria-pressed="${IT.st === k}">${esc(t)} <span class="n">${fmt(n)}</span></button>`).join('');
  // การ์ดแยกตามสถานะ: ยอดเงิน (ค่าสินค้าหลังส่วนลด ไม่รวมค่าส่ง) + ออเดอร์ + % ของออเดอร์ทั้งหมด · กดการ์ด = กรองรายการออเดอร์ด้านล่าง
  const stAmt = {}; SC.forEach(r => { stAmt[r.state] = (stAmt[r.state] || 0) + (+r.revenue || 0); });
  const stCards = ORDER_STATES.filter(([k]) => stCnt[k] || k === 'ส่งสำเร็จ').map(([k, c]) => `<button type="button" class="st-card st-${c}" data-s="${esc(k)}" aria-pressed="${IT.st === k}">
      <span class="st-card-l"><i class="st-dot" aria-hidden="true"></i>${esc(k)} ${tip(ST_INFO[k] + '<br>ยอด = ค่าสินค้าหลังส่วนลด ไม่รวมค่าส่ง · นับตามวันที่สั่งซื้อ<br>กดการ์ดเพื่อดูรายการออเดอร์สถานะนี้')}</span>
      <b class="st-card-v">${fmt2(stAmt[k] || 0)}</b><small class="st-card-s">${fmt(stCnt[k] || 0)} ออเดอร์${stAll ? ` · ${((stCnt[k] || 0) / stAll * 100).toFixed(1)}%` : ''}</small></button>`).join('');
  const dlTip = () => `ออเดอร์${IT.st === 'all' ? 'ทุกสถานะ' : ' สถานะ "' + IT.st + '"'} ${rangeText(RANGE.from, RANGE.to)} (ตามปุ่มสถานะที่เลือก)\nชีต 1 รายละเอียด: 1 แถว = สินค้าจริง 1 ตัว + สถานะ + เงินได้รับจริงราย SKU\nชีต 2 สรุปรายตะกร้า · ชีต 3 สรุปรายสินค้า (เฉพาะส่งสำเร็จ)`;
  el.innerHTML = `<section class="ui-metrics hero">
      ${metric('ยอดขาย', fmt2(rev), `${fmt(ord)} ออเดอร์ส่งสำเร็จ`, 'SKU Subtotal After Discount (ยอดหลังส่วนลด ไม่รวมค่าส่ง) ตัวเดียวกับหน้าภาพรวม<br>' + SALE_INFO)}
      ${metric('ได้รับจริง', fmt2(M.received), M.sales_settled ? `จากยอดขายที่โอนแล้ว ${fmt2(M.sales_settled)}` : 'ยังไม่มีออเดอร์ที่โอนแล้ว', RECV_INFO)}
      ${metric('รอโอน', fmt2(M.sales_pending), `${fmt(M.orders_pending)} ออเดอร์ส่งสำเร็จแล้ว แต่ TikTok ยังไม่โอน`, 'ยอดขายของออเดอร์ที่ส่งสำเร็จแล้ว แต่ยังไม่มีในรายงานรับเงิน<br>อัปรายงานรับเงินรอบถัดไปแล้วจะย้ายไปอยู่ใน "ได้รับจริง"')}
      ${metric('ชิ้นที่ยังหารเฉลี่ย', fmt(A.avg), A.byRsp ? `ตาม RSP แล้ว ${fmt(A.byRsp)} ชิ้น` : 'ยังไม่มีราคา RSP', 'ชิ้นที่อยู่ในชุดโปรและยังไม่มี RSP ครบทุกตัวในชุด จึงแบ่งยอดแบบหารเฉลี่ยเท่ากันทุกชิ้น<br>กรอก RSP ที่หน้าสต็อกแล้ว ระบบแบ่งตามสัดส่วน RSP ให้เอง')}</section>
    ${stAll ? `<section class="st-cards" aria-label="ยอดแยกตามสถานะ">${stCards}</section>` : ''}
    <section class="panel" id="itSum"><div class="panel-h"><h2>สรุปยอดขายและเงินที่ได้รับจริง ${tip(RECV_INFO)}</h2><span class="panel-sub">ออเดอร์ที่สั่งในช่วงนี้</span>
      <span style="flex:1"></span><div class="ui-presets" id="itTabs"><button type="button" data-t="basket">ตะกร้า</button><button type="button" data-t="item">สินค้าจริง</button></div></div><div class="wide" id="itSumBody"></div></section>
    <section class="panel" id="itOrders"><div class="panel-h"><h2>รายการออเดอร์ ${tip('ทุกสถานะ แตกเป็นสินค้าจริง · กดปุ่มสถานะเพื่อกรอง<br>ยอดขายในการ์ดและตารางด้านบน นับเฉพาะ "ส่งสำเร็จ"<br>ยอดของแต่ละบรรทัด (SKU) แบ่งให้สินค้าในชุด เศษสตางค์ไปรวมที่สินค้าตัวสุดท้าย รวมกลับเท่ายอดบรรทัดเสมอ<br>ได้รับจริง = เงินทั้งออเดอร์ตามรายงานรับเงิน')}</h2>
      <span style="flex:1"></span><div class="form-row"><input type="search" id="itQ" placeholder="ค้นหาหมายเลขคำสั่งซื้อ" value="${esc(IT.q)}" style="width:230px"><button type="button" class="btn" id="itGo">ค้นหา</button>
      <button type="button" class="btn pri it-dl" id="itDl" data-tip="${esc(dlTip())}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>ดาวน์โหลด Excel</button></div></div>
      <div class="ui-presets it-st" id="itSt">${stBtns}</div><div id="itBody"><div class="ui-skel sk-box"></div></div></section>`;
  const sumBody = () => {
    if (IT.tab === 'item') return `<table class="ui-table tbl prod" data-no-sort data-no-page><thead><tr><th class="num">#</th><th class="l">สินค้าจริง</th><th class="num">ชิ้น</th><th class="num">ยอดหลังแบ่ง ${tip('ยอดของบรรทัดที่แบ่งให้สินค้าแต่ละตัวแล้ว รวมกันเท่ายอดขาย')}</th><th class="num">ราคาเฉลี่ย / ชิ้น ${tip('ยอดหลังแบ่ง ÷ ชิ้น')}</th><th class="num">RSP ${tip('ราคา RSP ต่อชิ้น ใช้แบ่งยอดชุดโปร (กรอกที่หน้าสต็อก)<br>ชี้ที่ช่องเพื่อดูว่าแบ่งยอดแบบไหนกี่ชิ้น')}</th></tr></thead><tbody>
      ${L.map(([k, x], i) => `<tr><td class="num ui-muted">${i + 1}</td><td class="l">${names[k] && names[k] !== k ? `<span class="pn ui-trunc">${esc(names[k])}</span><small class="ui-code">${esc(k)}</small>` : `<span class="pn ui-code">${esc(k)}</span><small>ยังไม่มีชื่อ</small>`}</td><td class="num">${fmt(x.pcs)}</td><td class="num">${fmt2(x.amt)}</td><td class="num">${fmt2(x.pcs ? x.amt / x.pcs : 0)}</td><td class="num"><span class="has-tip" data-tip="${esc(wayTip(x))}">${rsp[k] ? fmt2(rsp[k]) : '—'}</span>${x.avg ? '<i class="m-dot" aria-hidden="true"></i>' : ''}</td></tr>`).join('')}
      </tbody><tfoot><tr><td></td><td class="l">รวม ${fmt(L.length)} รายการ</td><td class="num">${fmt(A.pcs)}</td><td class="num">${fmt2(A.amt)}</td><td></td><td></td></tr></tfoot></table>`;
    return BL.length ? `<table class="ui-table tbl prod" data-no-sort data-no-page><thead><tr><th class="num">#</th><th class="l">ตะกร้า</th><th class="num">ออเดอร์ ${tip('ออเดอร์ที่ส่งสำเร็จ')}</th><th class="num">ยอดขาย ${tip(SALE_INFO)}</th><th class="num">ได้รับจริง ${tip(RECV_INFO + '<br>ชี้ที่ตัวเลขเพื่อดูค่าธรรมเนียม / ค่าคอม / คืนเงิน')}</th><th class="num">รอโอน ${tip('ยอดขายที่ส่งสำเร็จแล้ว แต่ TikTok ยังไม่โอน')}</th></tr></thead><tbody>
      ${BL.map(([n, x], i) => `<tr><td class="num ui-muted">${i + 1}</td><td class="l"><span class="pn ui-trunc">${esc(n)}</span></td><td class="num">${fmt(x.orders)}</td><td class="num">${fmt2(x.sales)}</td><td class="num"><b class="has-tip" data-tip="${esc(moneyTip(x))}">${fmt2(x.received)}</b></td><td class="num">${x.sales_pending ? fmt2(x.sales_pending) : dash}</td></tr>`).join('')}
      </tbody><tfoot><tr><td></td><td class="l">รวม ${fmt(BL.length)} ตะกร้า</td><td class="num"><span class="has-tip" data-tip="ออเดอร์ที่มีหลายตะกร้า นับครั้งเดียวในแถวรวม จึงอาจน้อยกว่าผลบวกของแต่ละแถว">${fmt(M.orders)}</span></td><td class="num">${fmt2(M.sales)}</td><td class="num"><span class="has-tip" data-tip="${esc(moneyTip(M))}">${fmt2(M.received)}</span></td><td class="num">${M.sales_pending ? fmt2(M.sales_pending) : dash}</td></tr></tfoot></table>` : '<div class="empty-note">ยังไม่มีข้อมูลในช่วงนี้</div>';
  };
  const drawSum = () => { document.getElementById('itSumBody').innerHTML = sumBody(); document.querySelectorAll('#itTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === IT.tab)); pinSoon(); };
  document.querySelectorAll('#itTabs button').forEach(b => b.onclick = () => { IT.tab = b.dataset.t; drawSum(); }); drawSum();
  const go = () => { IT.q = document.getElementById('itQ').value.trim(); IT.page = 0; drawOrders(names); };
  document.getElementById('itGo').onclick = go; document.getElementById('itQ').onkeydown = e => { if (e.key === 'Enter') go(); };
  document.getElementById('itDl').onclick = e => exportItems(e.currentTarget, names, rsp, L, A, rev, BL, M);
  const pickSt = (st, scroll) => { IT.st = st; IT.page = 0;
    document.querySelectorAll('#itSt button').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === st));
    document.querySelectorAll('.st-card').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === st));
    document.getElementById('itDl').dataset.tip = dlTip(); drawOrders(names);
    if (scroll) document.getElementById('itOrders').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  document.querySelectorAll('#itSt button').forEach(b => b.onclick = () => pickSt(b.dataset.s));
  document.querySelectorAll('.st-card').forEach(b => b.onclick = e => { pickSt(IT.st === b.dataset.s ? 'all' : b.dataset.s, IT.st !== b.dataset.s); });
  drawOrders(names);
}
async function drawOrders(names) {
  const tok = ROUTE_TOK, box = document.getElementById('itBody'); if (!box) return;
  let q = DB.client.from('v_orders').select('order_id, d, state, reason, creator, revenue', { count: 'exact' }).gte('d', RANGE.from).lte('d', RANGE.to);
  if (IT.st !== 'all') q = q.eq('state', IT.st);
  if (IT.q) q = q.ilike('order_id', `%${IT.q}%`);
  const { data: O, count, error } = await q.order('d', { ascending: false }).order('order_id').range(IT.page * IT_PER, IT.page * IT_PER + IT_PER - 1);
  if (stale(tok)) return;
  if (error) return box.innerHTML = `<div class="empty-note" style="color:var(--bad)">โหลดไม่สำเร็จ: ${esc(error.message)}</div>`;
  if (!O.length) return box.innerHTML = `<div class="empty-note">${IT.q ? `ไม่พบหมายเลขคำสั่งซื้อนี้ในช่วงวันที่ที่เลือก${IT.st === 'all' ? '' : ` (สถานะ "${esc(IT.st)}")`}` : 'ไม่มีออเดอร์ในช่วงนี้'}</div>`;
  const ids = O.map(o => o.order_id);
  const items = v => DB.select(v, '*', x => x.in('order_id', ids).order('sku_id').order('line_no').order('k'));
  const [R, MO] = await Promise.all([items('v_order_items_all').catch(() => items('v_order_items')), DB.select('v_order_money', '*', x => x.in('order_id', ids)).catch(() => [])]);
  if (stale(tok)) return;
  const money = Object.fromEntries(MO.map(m => [m.order_id, m])), pages = Math.ceil(count / IT_PER);
  const MTIP = { 'ไม่ต้องแบ่ง': 'SKU ชิ้นเดียว ไม่ต้องแบ่งยอด', 'ตาม RSP': 'ชุดโปร: แบ่งยอดตามสัดส่วน RSP', 'หารเฉลี่ย': 'ชุดโปร: หารเฉลี่ยเท่ากันทุกชิ้น (ยังไม่มี RSP ครบในชุด)' };
  const recvCell = (o, n) => { const m = money[o.order_id];
    if (!m) return `<td class="num" rowspan="${n}">${SALE_STATES.includes(o.state) ? '<span class="ui-badge">รอโอน</span>' : `<span class="ui-muted has-tip" data-tip="ไม่มีเงินเข้า-ออกในรายงานรับเงิน">${dash}</span>`}</td>`;
    return `<td class="num" rowspan="${n}"><b class="has-tip" data-tip="${esc(`${moneyLines(m)}\n\nยอดขาย ${fmt2(o.revenue)}\nเงินเข้าล่าสุด ${dLong(String(m.last_settled).slice(0, 10))}`)}">${fmt2(m.received)}</b></td>`; };
  box.innerHTML = `<div class="wide"><table class="ui-table tbl it-tbl" data-no-sort data-no-page><thead><tr><th class="l">คำสั่งซื้อ</th><th class="l">วันที่สั่ง</th><th class="l">Creator</th><th class="num">ได้รับจริง ${tip('เงินทั้งออเดอร์ที่ TikTok โอนเข้าจริง หักค่าธรรมเนียม / ค่าคอม Creator / คืนเงินแล้ว<br>ชี้ที่ตัวเลขเพื่อดูรายละเอียด · รอโอน = ยังไม่มีในรายงานรับเงิน')}</th><th class="l">SKU</th><th class="num">ชุด</th><th class="num">ยอด SKU</th><th class="l">สินค้าจริง</th><th class="num">ชิ้น</th><th class="num">ราคาต่อชิ้น</th><th class="num">ยอดหลังแบ่ง ${tip('ยอดของ SKU ที่แบ่งให้สินค้าแต่ละตัว รวมกันเท่ายอด SKU<br>ชี้ที่ตัวเลขเพื่อดูวิธีแบ่ง · จุดสีส้ม = หารเฉลี่ยเพราะยังไม่มี RSP')}</th></tr></thead><tbody>
    ${O.map((o, oi) => { const items = R.filter(r => r.order_id === o.order_id), lines = [...new Set(items.map(r => r.sku_id + '|' + r.line_no))], n = items.length, cls = (oi % 2 ? ' o-alt' : '') + (SALE_STATES.includes(o.state) ? '' : ' o-void');
      const head = `<td class="l" rowspan="${n}"><span class="ui-code">${esc(o.order_id)}</span>${stBadge(o.state, o.reason)}</td><td class="l" rowspan="${n}">${dTh(o.d)}</td><td class="l" rowspan="${n}">${o.creator ? esc(o.creator) : dash}</td>${recvCell(o, n)}`;
      let first = true;
      return lines.map(key => { const g = items.filter(r => r.sku_id + '|' + r.line_no === key);
        return g.map((r, j) => { const tr = `<tr class="${first ? 'o-start' : ''}${cls}">${first ? head : ''}${j ? '' : `<td class="l" rowspan="${g.length}"><span class="ui-code">${esc(r.sku)}</span></td><td class="num" rowspan="${g.length}">${fmt(r.sets)}</td><td class="num" rowspan="${g.length}">${fmt2(r.line_amount)}</td>`}<td class="l"><span class="pn ui-trunc">${esc(names[r.item] || r.item)}</span><small class="ui-code">${esc(r.item)}</small></td><td class="num">${fmt(r.pcs)}</td><td class="num">${fmt2(r.amount / r.pcs)}</td><td class="num"><b class="has-tip" data-tip="${esc(MTIP[r.method] || r.method)}">${fmt2(r.amount)}</b>${r.method === 'หารเฉลี่ย' ? '<i class="m-dot" aria-hidden="true"></i>' : ''}</td></tr>`; first = false; return tr; }).join(''); }).join(''); }).join('')}
    </tbody></table></div>
    <div class="ui-pager"><span>ออเดอร์ ${fmt(IT.page * IT_PER + 1)}–${fmt(Math.min(count, IT.page * IT_PER + IT_PER))} จาก ${fmt(count)}</span><div class="ui-pager-btns"><button type="button" data-p="-1"${IT.page ? '' : ' disabled'}>‹ ก่อนหน้า</button><button type="button" aria-current="page">${fmt(IT.page + 1)} / ${fmt(pages)}</button><button type="button" data-p="1"${IT.page + 1 < pages ? '' : ' disabled'}>ถัดไป ›</button></div></div>`;
  box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { IT.page += +b.dataset.p; drawOrders(names); document.getElementById('itOrders').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  pinSoon();
}
// รายการเงินที่บวกลบแล้วเท่ากับ "ได้รับจริง" พอดี (ตามรายงานรับเงิน)
function moneyLines(x) {
  const adj = +x.received - +x.subtotal - +x.refund - +x.fees, sg = v => (v < 0 ? '− ' : '+ ') + fmt2(Math.abs(v));
  return [`ค่าสินค้า ${fmt2(x.subtotal)}`, `(หลังส่วนลดร้าน รวมส่วนลดที่ TikTok ออกให้)`, +x.refund ? `คืนเงินลูกค้า ${sg(+x.refund)}` : '', `ค่าธรรมเนียมทั้งหมด ${sg(+x.fees)}`, `(ในนี้ค่าคอม Creator ${fmt2(Math.abs(+x.commission))})`,
    Math.abs(adj) >= 0.005 ? `เงินชดเชย / ปรับยอด ${sg(adj)}` : '', `= ได้รับจริง ${fmt2(x.received)}`].filter(Boolean).join('\n');
}
// ดาวน์โหลด Excel: ชีตรายละเอียด (1 แถว = สินค้าจริง 1 ตัว + เงินได้รับจริงราย SKU) + สรุปรายตะกร้า + สรุปรายสินค้า + แถวตรวจรวมกลับ
async function exportItems(btn, names, rsp, L, A, rev, BL, M) {
  const label = btn.innerHTML; btn.disabled = true; btn.textContent = 'กำลังเตรียมไฟล์…';
  try {
    const st = IT.st, byState = q => st === 'all' ? q : q.eq('state', st);
    const items = v => DB.select(v, '*', q => byState(inRange(q)).order('d').order('order_id').order('sku_id').order('line_no').order('k'));
    const [R, LM] = await Promise.all([items('v_order_items_all').catch(() => st === 'all' || SALE_STATES.includes(st) ? items('v_order_items') : Promise.reject(new Error('ต้องรัน SQL 16 ก่อน จึงดาวน์โหลดสถานะอื่นได้'))),
      DB.select('v_line_money', 'order_id, sku_id, line_no, received, settled, last_settled', q => inRange(q)).catch(() => [])]);
    const lm = Object.fromEntries(LM.map(r => [r.order_id + '|' + r.sku_id + '|' + r.line_no, r]));
    const r2 = v => Math.round(v * 100) / 100;
    const detail = R.map(r => { const m = +r.k === 1 ? lm[r.order_id + '|' + r.sku_id + '|' + r.line_no] : null;
      const sale = r.is_sale == null ? SALE_STATES.includes(r.state) : !!r.is_sale;
      return { 'วันที่สั่ง': r.d, 'หมายเลขคำสั่งซื้อ': r.order_id, 'สถานะ': r.state, 'นับเป็นยอดขาย': sale ? 'ใช่' : 'ไม่', 'เหตุผล': r.reason || '', 'Creator': r.creator || '', 'SKU': r.sku, 'จำนวนชุด': +r.sets,
        'ยอด SKU (หลังส่วนลด)': +r.k === 1 ? +r.line_amount : null, 'ได้รับจริง (SKU)': m && m.settled ? +m.received : null, 'วันที่เงินเข้า': m && m.settled ? String(m.last_settled).slice(0, 10) : (+r.k === 1 && sale ? 'รอโอน' : ''),
        'รหัสสินค้าจริง': r.item, 'ชื่อสินค้า': names[r.item] || r.item, 'จำนวนชิ้น': +r.pcs, 'ราคาต่อชิ้น': r2(r.amount / r.pcs), 'ยอดหลังแบ่ง': +r.amount, 'วิธีแบ่ง': r.method }; });
    const S = (k, f = () => true) => r2(detail.filter(f).reduce((a, r) => a + (r[k] || 0), 0)), sumRow = (t, f) => ({ 'หมายเลขคำสั่งซื้อ': t, 'ยอด SKU (หลังส่วนลด)': S('ยอด SKU (หลังส่วนลด)', f), 'ได้รับจริง (SKU)': S('ได้รับจริง (SKU)', f), 'จำนวนชิ้น': S('จำนวนชิ้น', f), 'ยอดหลังแบ่ง': S('ยอดหลังแบ่ง', f) });
    const mixed = new Set(detail.map(r => r['นับเป็นยอดขาย'])).size > 1;
    detail.push({}, sumRow(mixed ? 'รวมทุกสถานะ' : 'รวม'), ...(mixed ? [sumRow('รวมเฉพาะส่งสำเร็จ (= ยอดขาย)', r => r['นับเป็นยอดขาย'] === 'ใช่')] : []));
    const baskets = BL.map(([n, x]) => ({ 'ตะกร้า': n, 'ออเดอร์': x.orders, 'ยอดขาย': r2(x.sales), 'ยอดขายที่โอนแล้ว': r2(x.sales_settled), 'ได้รับจริง': r2(x.received),
      'ค่าสินค้า (รายงานรับเงิน)': r2(x.subtotal), 'คืนเงินลูกค้า': r2(x.refund), 'ค่าธรรมเนียมทั้งหมด': r2(x.fees), 'ในนี้ค่าคอม Creator': r2(x.commission), 'เงินชดเชย / ปรับยอด': r2(x.received - x.subtotal - x.refund - x.fees), 'รอโอน': r2(x.sales_pending) }));
    baskets.push({}, { 'ตะกร้า': 'รวม', 'ออเดอร์': M.orders, 'ยอดขาย': r2(M.sales), 'ยอดขายที่โอนแล้ว': r2(M.sales_settled), 'ได้รับจริง': r2(M.received), 'ค่าสินค้า (รายงานรับเงิน)': r2(M.subtotal), 'คืนเงินลูกค้า': r2(M.refund), 'ค่าธรรมเนียมทั้งหมด': r2(M.fees), 'ในนี้ค่าคอม Creator': r2(M.commission), 'เงินชดเชย / ปรับยอด': r2(M.received - M.subtotal - M.refund - M.fees), 'รอโอน': r2(M.sales_pending) },
      { 'ตะกร้า': 'หมายเหตุ: ได้รับจริงรวมออเดอร์คืนสินค้า / ตีกลับที่มีเงินเข้า-ออกด้วย จึงอาจมากกว่าผลรวม "ได้รับจริง (SKU)" ในชีตรายละเอียดซึ่งมีเฉพาะออเดอร์ส่งสำเร็จ' });
    const summary = L.map(([k, x]) => ({ 'รหัสสินค้าจริง': k, 'ชื่อสินค้า': names[k] || k, 'ชิ้น': x.pcs, 'ยอดหลังแบ่ง': r2(x.amt), 'ราคาเฉลี่ยต่อชิ้น': r2(x.pcs ? x.amt / x.pcs : 0), 'RSP': rsp[k] || null, 'ชิ้นที่แบ่งตาม RSP': x.byRsp, 'ชิ้นที่หารเฉลี่ย': x.avg }));
    summary.push({}, { 'ชื่อสินค้า': 'รวมรายชิ้น', 'ชิ้น': A.pcs, 'ยอดหลังแบ่ง': r2(A.amt) }, { 'ชื่อสินค้า': 'ยอดขาย (ตรวจสอบ)', 'ยอดหลังแบ่ง': r2(rev) });
    const wb = XLSX.utils.book_new(), money = ['ยอด SKU (หลังส่วนลด)', 'ได้รับจริง (SKU)', 'ราคาต่อชิ้น', 'ยอดหลังแบ่ง', 'ราคาเฉลี่ยต่อชิ้น', 'RSP', 'ยอดขาย', 'ยอดขายที่โอนแล้ว', 'ได้รับจริง', 'ค่าสินค้า (รายงานรับเงิน)', 'ค่าธรรมเนียมทั้งหมด', 'ในนี้ค่าคอม Creator', 'คืนเงินลูกค้า', 'เงินชดเชย / ปรับยอด', 'รอโอน'];
    [['รายละเอียด', detail], ['สรุปรายตะกร้า', baskets], ['สรุปรายสินค้า', summary]].forEach(([n, rows]) => {
      if (!rows.length) return;
      const ws = XLSX.utils.json_to_sheet(rows), head = Object.keys(rows[0]), rng = XLSX.utils.decode_range(ws['!ref']);
      head.forEach((h, c) => { if (!money.includes(h)) return; for (let r = 1; r <= rng.e.r; r++) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell && cell.t === 'n') cell.z = '#,##0.00'; } });
      ws['!cols'] = head.map(h => ({ wch: Math.max(10, h.length + 4, h === 'ชื่อสินค้า' || h === 'ตะกร้า' ? 40 : 0, h === 'หมายเลขคำสั่งซื้อ' ? 26 : 0, h === 'เหตุผล' ? 30 : 0) }));
      XLSX.utils.book_append_sheet(wb, ws, n);
    });
    XLSX.writeFile(wb, `รายละเอียดออเดอร์_${RANGE.from}_${RANGE.to}${st === 'all' ? '' : '_' + st}.xlsx`);
  } catch (e) { uiAlert ? uiAlert('ดาวน์โหลดไม่สำเร็จ', { text: e.message, tone: 'bad' }) : alert(e.message); }
  btn.disabled = false; btn.innerHTML = label;
}

// ===== ออเดอร์ที่ต้องส่ง: ออเดอร์ที่แพ็ก (กดจัดเตรียมการจัดส่ง) ของวันที่เลือก (SQL 17) =====
// แบ่งรอบตามเวลาสั่งซื้อ: รอบ 1 = สั่งก่อนเวลาตัดรอบ (+ ค้างจากวันก่อน) · รอบ 2 = สั่งตั้งแต่เวลาตัดรอบ · เวลาตัดรอบเปลี่ยนได้ที่การ์ด (ทุกคนเห็นเหมือนกัน)
// ปุ่มกรองสถานะ: ทั้งหมด / รอขนส่งเข้ารับ / ขนส่งรับแล้ว (ตามไฟล์ที่อัปล่าสุด) · เลือกวันที่ย้อนหลังได้ที่แถบบน (TD.day ว่าง = วันนี้)
// ซ้าย = สินค้าจริง (ไว้นับสต็อก) · ขวา = ตะกร้า / ตัวเลือก (กี่ชุด)
const TD = { day: null, f: 'all' };
const TD_F = { all: 'ทั้งหมด', wait: 'รอขนส่งเข้ารับ', out: 'ขนส่งรับแล้ว' };
async function pageToday(el) {
  const tok = ROUTE_TOK, today = ymd(new Date()), day = TD.day && TD.day < today ? TD.day : today, isToday = day === today, p = { p_d: day };
  // แถบบน: ‹ วันที่ › + กลับวันนี้ (ช่องวันที่ใช้ปฏิทินของเว็บจาก ui.js)
  const shift = n => { const d = new Date(day + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  pageActs().innerHTML = `<div class="td-day"><button type="button" class="btn td-nav" id="tdPrev" data-tip="วันก่อนหน้า" aria-label="วันก่อนหน้า">‹</button>
    <input type="date" id="tdDate" value="${day}" max="${today}" aria-label="เลือกวันที่">
    <button type="button" class="btn td-nav" id="tdNext" data-tip="วันถัดไป" aria-label="วันถัดไป"${isToday ? ' disabled' : ''}>›</button>${isToday ? '<span class="td-today">วันนี้</span>' : '<button type="button" class="btn" id="tdToday">กลับวันนี้</button>'}</div>`;
  const goDay = d => { TD.day = !d || d >= today ? null : d; route(true); };
  document.getElementById('tdPrev').onclick = () => goDay(shift(-1));
  document.getElementById('tdNext').onclick = () => goDay(shift(1));
  if (!isToday) document.getElementById('tdToday').onclick = () => goDay(null);
  const di = document.getElementById('tdDate');
  di.addEventListener('change', () => { if (di.value && di.value !== day) goDay(di.value); });
  let SM, IT2, SET, CS, U;
  try {
    [SM, IT2, SET, CS, U] = await Promise.all([DB.rpc('ship_day_summary', p), DB.rpc('ship_day_items', p), DB.rpc('ship_day_sets', p),
      DB.select('app_settings', 'value', q => q.eq('key', 'ship_cutoff')).catch(() => []),
      DB.select('uploads', 'uploaded_at', q => q.eq('kind', 'orders').order('uploaded_at', { ascending: false }).limit(1)).catch(() => [])]);
  } catch (e) { if (!stale(tok)) el.innerHTML = `<div class="panel empty-note" style="color:var(--bad)">โหลดไม่สำเร็จ: ${esc(e.message)}<br><small>ถ้ายังไม่ได้รัน sql/17_ship_day.sql ให้รันก่อน</small></div>`; return; }
  if (stale(tok)) return;
  const S0 = (Array.isArray(SM) ? SM[0] : SM) || {}, N = k => +S0[k] || 0, hmOf = t => new Date(t).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
  const cut = (CS[0] && /^\s*([01]?\d|2[0-3])[:.][0-5]\d\s*$/.test(CS[0].value) ? CS[0].value.trim().replace('.', ':').padStart(5, '0') : '13:00');
  const at = U[0] ? new Date(U[0].uploaded_at) : null, fileTxt = at ? dLong(ymd(at)) + ' ' + hmOf(at) : '—', upToday = at && ymd(at) === today;
  const dayTxt = isToday ? 'วันนี้' : `วันที่ ${dLong(day)}`;
  // ค่าแยก รอบ × สถานะ → เลือกตามปุ่มกรอง: all = รอเข้ารับ + รับแล้ว
  const pick = (w, o) => ({ all: w + o, wait: w, out: o });
  const L0 = IT2.map(r => { const r1 = pick(+r.r1_wait, +r.r1_out), r2 = pick(+r.r2_wait, +r.r2_out), t = r1.all + r2.all, before = r.counted ? +r.before : null;
    return { k: r.item, name: r.name, r1, r2, t, before, after: before == null ? null : before - t }; });
  const tAll = L0.reduce((a, x) => ({ r1: a.r1 + x.r1.all, r2: a.r2 + x.r2.all, t: a.t + x.t }), { r1: 0, r2: 0, t: 0 });
  const short = L0.filter(x => x.after != null && x.after < 0), noStock = L0.filter(x => x.t && x.before == null);
  // ตะกร้า → ตัวเลือก · แถวที่ sku ว่าง = ยอดรวมของตะกร้า (นับออเดอร์ไม่ซ้ำ)
  const BK = {};
  SET.forEach(r => { const b = BK[r.basket] = BK[r.basket] || { name: r.basket, sk: [] };
    const x = { sku: r.sku, v: r.variation, o: { all: +r.orders, wait: +r.wait_orders, out: +r.out_orders }, r1: pick(+r.r1_wait, +r.r1_out), r2: pick(+r.r2_wait, +r.r2_out) };
    if (r.sku == null) Object.assign(b, x, { sku: null }); else b.sk.push(x); });
  const oldChip = N('stale_orders') ? `<span class="ui-badge warn has-tip td-old" data-tip="${esc('ออเดอร์ที่ไฟล์เก่าบอกว่ายังไม่ส่ง แต่ไม่มีไฟล์ไหนยืนยันตั้งแต่วันนั้น ไม่รู้ว่าตอนนี้ขนส่งรับไปแล้วหรือยัง\nวิธีแก้: ตอน export ไฟล์ เลือกช่วงวันที่ย้อนหลังให้ครอบคลุม เช่น 7 วันล่าสุด แล้วอัปอีกครั้ง')}">ไม่รู้สถานะล่าสุด ${fmt(N('stale_orders'))} ออเดอร์ · ไม่นับรวม</span>` : '';
  const fCnt = { all: N('orders'), wait: N('wait_orders'), out: N('out_orders') };
  const fTip = { all: `ทุกออเดอร์ที่แพ็ก${dayTxt}`, wait: 'แพ็กแล้ว ขนส่งยังไม่มารับ (ตามไฟล์ล่าสุด)', out: 'ขนส่งรับไปแล้ว (มี Shipped Time ในไฟล์)' };
  const r1Tip = `สั่งซื้อก่อน ${cut} น. ของ${dayTxt}<br>รวมออเดอร์ค้างจากวันก่อนที่ขนส่งยังไม่รับ`, r2Tip = `สั่งซื้อตั้งแต่ ${cut} น. ของ${dayTxt}`;
  el.innerHTML = `<section class="ui-metrics hero td-hero">
      ${metric('ออเดอร์ที่แพ็ก', fmt(N('orders')), `รอบ 1: ${fmt(N('r1_orders'))} · รอบ 2: ${fmt(N('r2_orders'))}${isToday && N('not_ready') ? ` · ยังไม่เตรียม: ${fmt(N('not_ready'))}` : ''}`, `ออเดอร์ที่กดจัดเตรียมการจัดส่ง${dayTxt} รวมที่ขนส่งรับไปแล้ว<br>รอบ 1 = ${r1Tip}<br>รอบ 2 = ${r2Tip}<br>รอขนส่งเข้ารับ ${fmt(N('wait_orders'))} · ขนส่งรับแล้ว ${fmt(N('out_orders'))}` + (isToday ? '<br>ยังไม่เตรียม = ยังไม่กดจัดเตรียมการจัดส่ง ไม่นับรวม' : '') + (N('pre_orders') ? `<br>ในนี้ Pre-order ${fmt(N('pre_orders'))} ออเดอร์` : ''))}
      ${metric('ชิ้นที่แพ็ก', fmt(tAll.t), `รอบ 1: ${fmt(tAll.r1)} · รอบ 2: ${fmt(tAll.r2)}`, 'นับเป็นชิ้นจริง ชุดโปรแตกเป็นสินค้าในชุดแล้ว')}
      ${metric('สต็อกไม่พอ', short.length ? `<span style="color:var(--bad)">${fmt(short.length)}</span>` : '0', short.length ? 'รายการ เหลือหลังส่งติดลบ' : noStock.length ? `พอ · ยังไม่ตั้งสต็อก ${fmt(noStock.length)} รายการ` : 'พอทุกรายการ', 'สต็อกก่อนส่ง − ชิ้นที่แพ็กทั้งหมด ติดลบ<br>นับเฉพาะสินค้าที่ตั้งสต็อกตั้งต้นแล้ว (หน้าสต็อก)')}
      ${metric('เวลาตัดรอบ', `${cut} น. <button type="button" class="td-cut-btn" id="tdCut">เปลี่ยน</button>`, isToday ? (upToday ? `ไฟล์ล่าสุด วันนี้ ${hmOf(at)}` : '<span style="color:var(--warn)">ยังไม่ได้อัปไฟล์วันนี้</span>') : `ไฟล์ล่าสุด ${fileTxt}`, `ดูจากเวลาที่ลูกค้าสั่งซื้อ: ก่อน ${cut} น. = รอบ 1 · ตั้งแต่ ${cut} น. = รอบ 2<br>เปลี่ยนเวลาได้ที่ปุ่ม "เปลี่ยน" (ทุกคนเห็นเหมือนกัน · ใช้กับวันที่ดูย้อนหลังด้วย)<br>สถานะรอเข้ารับ / รับแล้ว อัปเดตเมื่ออัปไฟล์คำสั่งซื้อใหม่`)}</section>
    <div class="td-bar"><div class="ui-presets td-f" id="tdF">${Object.keys(TD_F).map(k => `<button type="button" data-f="${k}" aria-pressed="${TD.f === k}" data-tip="${esc(fTip[k])}">${TD_F[k]} <span class="n">${fmt(fCnt[k])}</span></button>`).join('')}</div><span style="flex:1"></span>${oldChip}</div>
    <div class="td-grid">
      <section class="panel td-panel td-p-item"><div class="panel-h"><h2>สินค้าจริง · ไว้นับสต็อก ${tip(`แตกออเดอร์ที่แพ็ก${dayTxt}เป็นสินค้าจริง (ชุดโปรแตกเป็นสินค้าในชุดแล้ว)<br>เหลือหลังส่ง = ของบนชั้นที่ควรนับได้ หลังแพ็กครบ (ดูได้เมื่อเลือก "ทั้งหมด")`)}</h2>
        <span style="flex:1"></span><button type="button" class="btn td-print" data-p="item">พิมพ์ใบนับ</button></div>
        <div class="print-h" id="tdPhI"></div><div id="tdItem"></div></section>
      <section class="panel td-panel td-p-basket"><div class="panel-h"><h2>ตะกร้า / ตัวเลือก ${tip('แต่ละตะกร้า / ตัวเลือก แพ็กกี่ชุดในแต่ละรอบ ตามสถานะที่เลือก')}</h2>
        <span style="flex:1"></span><button type="button" class="btn td-print" data-p="basket">พิมพ์</button></div>
        <div class="print-h" id="tdPhB"></div><div id="tdBk"></div></section>
    </div>`;
  const n0 = v => v ? fmt(v) : dash;
  const draw = () => {
    const f = TD.f, all = f === 'all', fl = all ? '' : ` · ${TD_F[f]}`, tt = x => x.r1[f] + x.r2[f];
    const mob = x => `<small class="td-mob">รอบ 1: ${fmt(x.r1[f])} · รอบ 2: ${fmt(x.r2[f])}</small>`;
    const name = x => (x.name && x.name !== x.k ? `<span class="pn ui-trunc">${esc(x.name)}</span><small class="ui-code">${esc(x.k)}</small>` : `<span class="pn ui-code">${esc(x.k)}</span>`) + mob(x);
    const L = L0.filter(x => tt(x)).sort((a, b) => tt(b) - tt(a) || (a.k < b.k ? -1 : 1));
    const A = L.reduce((a, x) => ({ r1: a.r1 + x.r1[f], r2: a.r2 + x.r2[f] }), { r1: 0, r2: 0 });
    const BL = Object.values(BK).filter(b => tt(b)).map(b => ({ ...b, sk: b.sk.filter(k => tt(k)).sort((x, y) => tt(y) - tt(x) || (x.sku < y.sku ? -1 : 1)) })).sort((x, y) => tt(y) - tt(x) || (x.name < y.name ? -1 : 1));
    const B = BL.reduce((a, b) => ({ r1: a.r1 + b.r1[f], r2: a.r2 + b.r2[f] }), { r1: 0, r2: 0 });
    const empty = `<div class="empty-note">ไม่มีออเดอร์${all ? 'ที่แพ็ก' : `สถานะ "${TD_F[f]}"`}${dayTxt}${isToday && !upToday ? ' (วันนี้ยังไม่ได้อัปไฟล์คำสั่งซื้อ)' : ''}</div>`;
    document.getElementById('tdItem').innerHTML = !L.length ? empty : `<div class="wide"><table class="ui-table tbl prod td-tbl${all ? '' : ' td-one'}" data-no-sort data-no-page><thead><tr><th class="num">#</th><th class="l">สินค้าจริง</th>
      <th class="num">รอบ 1 ${tip(r1Tip)}</th><th class="num">รอบ 2 ${tip(r2Tip)}</th><th class="num td-sum">รวม ${tip(`รอบ 1 + รอบ 2 (ชิ้นจริง ชุดโปรแตกแล้ว)${all ? '' : ` · เฉพาะ "${TD_F[f]}"`}`)}</th>${all ? `
      <th class="num">สต็อกก่อนส่ง ${tip(`สต็อก ณ ต้น${dayTxt} ก่อนแพ็ก<br>= ตั้งต้น + รับเข้า (ถึง${dayTxt}) − ส่งออก (ก่อน${dayTxt})`)}</th><th class="num">เหลือหลังส่ง ${tip('สต็อกก่อนส่ง − รวม<br>= ของบนชั้นที่ควรนับได้ หลังแพ็กครบ')}</th>` : ''}<th class="num print-only">นับได้</th></tr></thead><tbody>
      ${L.map((x, i) => `<tr><td class="num ui-muted">${i + 1}</td><td class="l">${name(x)}</td><td class="num">${n0(x.r1[f])}</td><td class="num">${n0(x.r2[f])}</td><td class="num td-sum"><b>${fmt(tt(x))}</b></td>${all ? `
        <td class="num">${x.before == null ? `<a href="#stock" class="ui-muted has-tip" data-tip="ยังไม่ได้กรอกสต็อกตั้งต้น (หรือวันตั้งต้นหลังวันที่เลือก) · กดเพื่อไปหน้าสต็อก">ยังไม่ตั้ง</a>` : fmt(x.before)}</td>
        <td class="num">${x.after == null ? dash : x.after < 0 ? `<span class="ui-chip dn">ขาด ${fmt(-x.after)}</span>` : `<b>${fmt(x.after)}</b>`}</td>` : ''}<td class="num print-only"></td></tr>`).join('')}
      </tbody><tfoot><tr><td></td><td class="l">รวม ${fmt(L.length)} รายการ</td><td class="num">${fmt(A.r1)}</td><td class="num">${fmt(A.r2)}</td><td class="num td-sum">${fmt(A.r1 + A.r2)}</td>${all ? '<td></td><td></td>' : ''}<td class="print-only"></td></tr></tfoot></table></div>`;
    const nums = x => `<td class="num">${fmt(x.o[f])}</td><td class="num">${n0(x.r1[f])}</td><td class="num">${n0(x.r2[f])}</td><td class="num td-sum"><b>${fmt(tt(x))}</b></td>`;
    document.getElementById('tdBk').innerHTML = !BL.length ? empty : `<div class="wide"><table class="ui-table tbl prod td-bk" data-no-sort data-no-page><thead><tr><th class="num">#</th><th class="l">ตะกร้า / ตัวเลือก ${tip('ตะกร้า = สินค้าที่ลงขายใน TikTok<br>ตะกร้าที่มีหลายตัวเลือก แสดงแต่ละตัวเลือกต่อท้าย (ชื่อจากช่อง Variation · รหัสคือ Seller SKU)')}</th>
      <th class="num">ออเดอร์</th><th class="num">รอบ 1 ${tip(r1Tip + '<br>นับเป็นชุด (ตะกร้าโปร 1 ชุด = 1)')}</th><th class="num">รอบ 2 ${tip(r2Tip + '<br>นับเป็นชุด (ตะกร้าโปร 1 ชุด = 1)')}</th><th class="num td-sum">รวม ${tip('รอบ 1 + รอบ 2 (ชุด)')}</th></tr></thead><tbody>
      ${BL.map((b, i) => `<tr class="bk-row"><td class="num ui-muted">${i + 1}</td><td class="l"><span class="pn ui-trunc"><b>${esc(b.name)}</b></span>${b.sk.length === 1 ? `<small class="ui-code">${esc(b.sk[0].sku)}</small>` : `<small class="ui-muted">${b.sk.length} ตัวเลือก</small>`}${mob(b)}</td>${nums(b)}</tr>`
        + (b.sk.length > 1 ? b.sk.map(k => `<tr class="bk-sub"><td></td><td class="l"><span class="pn ui-trunc">${esc(k.v || k.sku)}</span>${k.v ? `<small class="ui-code">${esc(k.sku)}</small>` : ''}${mob(k)}</td>${nums(k)}</tr>`).join('') : '')).join('')}
      </tbody><tfoot><tr><td></td><td class="l">รวม ${fmt(BL.length)} ตะกร้า</td><td class="num">${fmt(fCnt[f])}</td><td class="num">${fmt(B.r1)}</td><td class="num">${fmt(B.r2)}</td><td class="num td-sum">${fmt(B.r1 + B.r2)}</td></tr></tfoot></table></div>`;
    document.getElementById('tdPhI').textContent = `ใบนับสินค้า · ${dLong(day)}${fl} · ${fmt(fCnt[f])} ออเดอร์ ${fmt(A.r1 + A.r2)} ชิ้น (รอบ 1: ${fmt(A.r1)} · รอบ 2: ${fmt(A.r2)}) · ตัดรอบ ${cut} · ข้อมูลจากไฟล์ ${fileTxt}`;
    document.getElementById('tdPhB').textContent = `ตะกร้า / ตัวเลือก · ${dLong(day)}${fl} · ${fmt(fCnt[f])} ออเดอร์ ${fmt(B.r1 + B.r2)} ชุด (รอบ 1: ${fmt(B.r1)} · รอบ 2: ${fmt(B.r2)}) · ตัดรอบ ${cut} · ข้อมูลจากไฟล์ ${fileTxt}`;
    el.querySelectorAll('.td-print').forEach(b => { b.disabled = !(b.dataset.p === 'item' ? L.length : BL.length); });
    document.querySelectorAll('#tdF button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
    pinSoon();
  };
  document.querySelectorAll('#tdF button').forEach(b => b.onclick = () => { TD.f = b.dataset.f; draw(); });
  draw();
  // เปลี่ยนเวลาตัดรอบ (เก็บในฐานข้อมูล ทุกคนเห็นเหมือนกัน)
  document.getElementById('tdCut').onclick = async () => {
    const v = await uiPrompt('เปลี่ยนเวลาตัดรอบ', { text: `ลูกค้าสั่งซื้อก่อนเวลานี้ = รอบ 1 · ตั้งแต่เวลานี้ = รอบ 2\nใส่แบบ 24 ชั่วโมง เช่น 13:00 หรือ 13:30`, value: cut, ok: 'บันทึก' });
    if (v == null) return;
    const m = String(v).trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
    if (!m) return uiAlert('เวลาไม่ถูกต้อง', { text: 'ใส่แบบ 24 ชั่วโมง เช่น 13:00 หรือ 13:30', tone: 'bad' });
    const val = `${m[1].padStart(2, '0')}:${m[2]}`;
    try { await DB.upsert('app_settings', [{ key: 'ship_cutoff', value: val, updated_at: new Date().toISOString() }], 'key'); clearCache(); route(true); }
    catch (e) { uiAlert('บันทึกไม่สำเร็จ', { text: e.message, tone: 'bad' }); }
  };
  // พิมพ์ทีละตาราง: ตารางที่ไม่ได้กดพิมพ์จะถูกซ่อนตอนพิมพ์
  el.querySelectorAll('.td-print').forEach(btn => btn.onclick = () => { document.body.dataset.print = btn.dataset.p; window.print(); });
  window.onafterprint = () => { delete document.body.dataset.print; };
}

// ===== สต็อก + ราคา RSP: รายการสินค้าจริงทุกตัวที่เคยขาย (ดึงให้เอง) · กรอกชื่อ / RSP / สต็อกตั้งต้นในตาราง · บันทึกรับเข้า =====
async function pageStock(el) {
  const tok = ROUTE_TOK;
  const rows = await selFresh('v_stock', false), today = ymd(new Date());
  if (stale(tok)) return;
  const noRsp = rows.filter(r => !(+r.rsp > 0)).length, notCounted = rows.filter(r => !r.counted).length, low = rows.filter(r => r.days_left != null && +r.days_left < +r.min_days).length;
  const num = v => v == null || v === '' ? '' : +v;
  el.innerHTML = `<section class="ui-metrics hero">${metric('สินค้าจริง', fmt(rows.length), 'รายการ', 'สินค้าจริงทุกตัวที่เคยขาย (แตกจากรหัส SKU) + ที่เพิ่มเอง')}${metric('ยังไม่มี RSP', fmt(noRsp), noRsp ? 'ชุดโปรที่มีสินค้าเหล่านี้จะหารเฉลี่ย' : 'ครบแล้ว', 'RSP ใช้แบ่งยอดชุดโปรในหน้ารายละเอียดออเดอร์')}
      ${metric('ยังไม่ตั้งสต็อก', fmt(notCounted), 'ยังไม่กรอกสต็อกตั้งต้น', 'กรอกสต็อกตั้งต้น + วันที่นับ แล้วระบบเริ่มนับคงเหลือให้')}${metric('ใกล้หมด', fmt(low), 'ขายได้อีกน้อยกว่ากำหนด', 'ขายได้อีก (วัน) น้อยกว่าจำนวนวันขั้นต่ำของสินค้านั้น (ตั้งต้น 14 วัน)')}</section>
    <section class="panel"><div class="panel-h"><h2>สินค้าและสต็อก ${tip('กรอกได้ในตาราง แล้วกดบันทึก<br>ชื่อ: ใช้แสดงทุกหน้า (เว้นว่าง = ใช้ชื่อจากไฟล์คำสั่งซื้อ)<br>RSP: ราคาต่อชิ้น ใช้แบ่งยอดชุดโปร<br>สต็อกตั้งต้น + วันที่นับ: เริ่มนับคงเหลือ = ตั้งต้น + รับเข้า − ส่งออก (นับชิ้นจริง ตั้งแต่วันที่นับ)<br>ขายได้อีก = คงเหลือ ÷ ส่งออกเฉลี่ย 30 วัน')}</h2>
      <span style="flex:1"></span><span class="ui-muted" id="stDirty"></span><button type="button" class="btn pri" id="stSave" disabled>บันทึก</button></div>
      <div class="wide"><table class="ui-table tbl st-tbl" data-no-sort data-no-page><thead><tr><th class="l">สินค้าจริง</th><th class="num">RSP (บาท)</th><th class="num">สต็อกตั้งต้น</th><th class="l">วันที่นับ</th><th class="num">รับเข้า</th><th class="num">ส่งออก</th><th class="num">คงเหลือ</th><th class="num">ส่งเฉลี่ย / วัน</th><th class="num">ขายได้อีก</th></tr></thead><tbody>
      ${rows.map(r => `<tr data-sku="${esc(r.sku)}"><td class="l"><span class="ui-code">${esc(r.sku)}</span><input class="st-in st-nm" data-f="name" value="${esc(r.name_set || '')}" placeholder="${esc(r.name !== r.sku ? r.name : 'ตั้งชื่อสินค้า')}"></td>
        <td class="num"><input class="st-in st-n" data-f="rsp" type="number" min="0" step="0.01" value="${num(r.rsp)}" placeholder="—"></td>
        <td class="num"><input class="st-in st-n" data-f="opening_stock" type="number" min="0" step="1" value="${num(r.opening_stock)}" placeholder="—"></td>
        <td class="l"><input class="st-in" data-f="opening_date" type="date" value="${String(r.opening_date || '').slice(0, 10)}" max="${today}"></td>
        <td class="num">${r.counted ? fmt(r.stock_in) : dash}</td><td class="num">${r.counted ? fmt(r.shipped) : dash}</td>
        <td class="num">${r.counted ? `<b${+r.on_hand < 0 ? ' style="color:var(--bad)"' : ''}>${fmt(r.on_hand)}</b>` : dash}</td><td class="num">${fmt1(r.avg_day)}</td>
        <td class="num">${r.days_left == null ? dash : `<span class="ui-chip ${+r.days_left < +r.min_days ? 'dn' : 'up'}">${fmt(r.days_left)} วัน</span>`}</td></tr>`).join('') || '<tr><td colspan="9" class="l ui-muted">ยังไม่มีสินค้า — อัปโหลดไฟล์คำสั่งซื้อก่อน</td></tr>'}
      </tbody></table></div></section>
    <section class="panel"><div class="panel-h"><h2>บันทึกรับสินค้าเข้า ${tip('จำนวนเป็นชิ้นจริง · นับเฉพาะรับเข้าตั้งแต่วันที่นับสต็อกตั้งต้นของสินค้านั้น')}</h2></div>
      <div class="form-row"><select id="siSku" style="min-width:260px"><option value="">เลือกสินค้า</option>${rows.map(r => `<option value="${esc(r.sku)}">${esc(r.sku)} · ${esc(r.name)}</option>`).join('')}</select>
      <input id="siQty" type="number" min="1" placeholder="จำนวน (ชิ้น)" style="width:130px"><input id="siDate" type="date" value="${today}" max="${today}"><input id="siNote" placeholder="หมายเหตุ" style="flex:1;min-width:160px"><button class="btn pri" id="siSave">บันทึก</button></div><div class="gate-err" id="siMsg" style="margin-top:6px"></div></section>`;
  // แก้ในตาราง: เทียบกับค่าเดิม นับแถวที่เปลี่ยน แล้วบันทึกทีเดียว
  const dirty = () => [...el.querySelectorAll('.st-tbl tbody tr[data-sku]')].filter(tr => [...tr.querySelectorAll('.st-in')].some(i => i.value !== i.defaultValue));
  const mark = () => { const d = dirty(); el.querySelectorAll('.st-tbl tbody tr').forEach(tr => tr.classList.toggle('is-dirty', d.includes(tr))); document.getElementById('stSave').disabled = !d.length; document.getElementById('stDirty').textContent = d.length ? `แก้ไข ${fmt(d.length)} รายการ ยังไม่บันทึก` : ''; };
  el.querySelectorAll('.st-in').forEach(i => { i.addEventListener('input', mark); i.addEventListener('change', mark); });
  document.getElementById('stSave').onclick = async e => {
    const btn = e.currentTarget, rowsOut = dirty().map(tr => { const v = f => tr.querySelector(`[data-f="${f}"]`).value.trim(); return { sku: tr.dataset.sku, name: v('name') || null, rsp: v('rsp') === '' ? null : +v('rsp'), opening_stock: v('opening_stock') === '' ? null : +v('opening_stock'), opening_date: v('opening_date') || null }; });
    const bad = rowsOut.find(r => (r.opening_stock == null) !== (r.opening_date == null));
    if (bad) { await uiAlert('กรอกสต็อกตั้งต้นและวันที่นับคู่กัน', { text: `สินค้า ${bad.sku}: ต้องมีทั้งจำนวนตั้งต้นและวันที่นับ หรือเว้นว่างทั้งคู่`, tone: 'bad' }); return; }
    btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    try { await DB.upsert('products', rowsOut, 'sku'); clearCache(); route(); loadFreshness(true); } catch (x) { btn.disabled = false; btn.textContent = 'บันทึก'; uiAlert('บันทึกไม่สำเร็จ', { text: x.message, tone: 'bad' }); }
  };
  document.getElementById('siSave').onclick = async () => {
    const sku = siSku.value, qty = +siQty.value, msg = document.getElementById('siMsg');
    if (!sku || !(qty > 0)) { msg.textContent = 'กรุณาเลือกสินค้าและกรอกจำนวน'; return; }
    msg.textContent = ''; await DB.insert('stock_in', { sku, qty, moved_on: siDate.value, note: siNote.value || null }); clearCache(); route(); loadFreshness(true);
  };
}

// ===== เงินเข้า: รายได้ − ค่าธรรมเนียมทั้งหมด (รวมค่าคอม Creator แล้ว) + ปรับยอด / ชดเชย = เงินเข้า · ตามรายงานรับเงิน นับตามวันที่เงินเข้า =====
async function pageMoney(el) {
  const tok = ROUTE_TOK;
  const rows = [...await sel('v_settlement_daily')].sort((a, b) => a.d < b.d ? 1 : -1).map(r => ({ ...r, adj: +r.amount - +r.revenue - +r.fees }));
  if (stale(tok)) return;
  const S = k => rows.reduce((a, r) => a + (+r[k] || 0), 0), feePct = S('revenue') ? Math.abs(S('fees')) / S('revenue') * 100 : 0;
  const neg = v => `<span class="ui-muted">${fmt(v)}</span>`;
  el.innerHTML = `<section class="ui-metrics hero money-hero">${metric('รายได้', fmt(S('revenue')), 'ค่าสินค้า หักคืนเงินลูกค้าแล้ว', 'รายได้ทั้งหมดตามรายงานรับเงิน (ก่อนหักค่าธรรมเนียม)<br>= ค่าสินค้าหลังส่วนลดร้าน (รวมส่วนลดที่ TikTok ออกให้) − คืนเงินลูกค้า')}
      ${metric('− ค่าธรรมเนียมทั้งหมด', fmt(Math.abs(S('fees'))), `${feePct.toFixed(1)}% ของรายได้ · ในนี้ค่าคอม Creator ${fmt(Math.abs(S('affiliate_commission')))}`, 'ค่าธรรมเนียมทุกอย่างที่ TikTok หัก<br>รวมค่าคอมมิชชั่น TikTok / ค่าคอม Creator / ค่าธรรมเนียมคำสั่งซื้อ / ค่าส่งสุทธิ ฯลฯ<br>ค่าคอม Creator <b>อยู่ในก้อนนี้แล้ว</b> ไม่ต้องหักซ้ำ')}
      ${metric('+ ปรับยอด / ชดเชย', fmt(S('adj')), 'เงินชดเชย / รายการปรับยอดจาก TikTok', 'เงินเข้า − รายได้ + ค่าธรรมเนียม (เช่น เงินชดเชยด้านโลจิสติกส์)')}
      ${metric('= เงินเข้า', fmt(S('amount')), `${fmt(S('orders'))} ออเดอร์`, 'ยอดที่ TikTok โอนเข้าจริง หักค่าธรรมเนียมและค่าคอม Creator แล้ว · นับตามวันที่เงินเข้า')}</section>
    <section class="panel"><div class="panel-h"><h2>เงินเข้ารายวัน</h2></div><div class="wide"><table class="ui-table tbl" data-no-page><thead><tr><th class="l">วันที่เงินเข้า</th><th class="num">ออเดอร์</th><th class="num">รายได้</th><th class="num">ค่าธรรมเนียม</th><th class="num">ในนี้ค่าคอม Creator ${tip('เป็นส่วนหนึ่งของค่าธรรมเนียม (ไม่ใช่หักเพิ่ม)')}</th><th class="num">ปรับยอด</th><th class="num">เงินเข้า</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td class="l">${dFull(r.d)}</td><td class="num">${fmt(r.orders)}</td><td class="num">${fmt(r.revenue)}</td><td class="num">${fmt(r.fees)}</td><td class="num">${neg(r.affiliate_commission)}</td><td class="num">${Math.round(r.adj) ? fmt(r.adj) : dash}</td><td class="num"><b>${fmt(r.amount)}</b></td></tr>`).join('') || '<tr><td colspan="7" class="l ui-muted">ยังไม่มีข้อมูลเงินเข้าในช่วงนี้ — อัปโหลดรายงานรับเงินที่หน้า "อัปโหลด"</td></tr>'}
    </tbody>${rows.length ? `<tfoot><tr><td class="l">รวม</td><td class="num">${fmt(S('orders'))}</td><td class="num">${fmt(S('revenue'))}</td><td class="num">${fmt(S('fees'))}</td><td class="num">${neg(S('affiliate_commission'))}</td><td class="num">${fmt(S('adj'))}</td><td class="num">${fmt(S('amount'))}</td></tr></tfoot>` : ''}</table></div></section>`;
}

// ===== ตัวสลับหน้า (#ชื่อหน้า) =====
function pageActs() { let a = document.getElementById('pageActs'); if (!a) { a = document.createElement('div'); a.id = 'pageActs'; a.className = 'page-acts'; document.getElementById('range').before(a); } return a; }
let PREFETCHED = '', ROUTE_TOK = 0;
const stale = tok => tok !== ROUTE_TOK;   // true = ผู้ใช้กดไปเมนูอื่นแล้ว หน้านี้ไม่ต้องวาดต่อ
async function route(quiet) {
  const tok = ++ROUTE_TOK;
  if (!quiet) closeCreator(); const keepY = quiet ? scrollY : 0; pageActs().innerHTML = '';
  const id = (location.hash || '#today').slice(1), pg = PAGES.find(p => p[0] === id) || PAGES[0];
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.p === pg[0]));
  document.getElementById('pageTitle').textContent = pg[1]; document.getElementById('pageSub').textContent = PAGE_SUB[pg[0]] || '';
  document.getElementById('range').style.display = ['today', 'stock', 'upload'].includes(pg[0]) ? 'none' : '';   // ซ่อนแบบไม่กินที่ (จอ ≤1440 หน้าออเดอร์ที่ต้องส่งจะไม่ขึ้นบรรทัดใหม่)
  const el = document.getElementById('content'); if (!quiet) el.innerHTML = pg[0] === 'upload' ? '' : SKEL;
  try { await ({ today: pageToday, overview: pageOverview, creators: pageCreators, products: pageProducts, items: pageItems, stock: pageStock, money: pageMoney, upload: pageUpload })[pg[0]](el); if (stale(tok)) return; limitRows(el); if (window.UI && UI.fit) UI.fit(); if (quiet) scrollTo(0, keepY); pinSoon();
    if (PREFETCHED !== RANGE.from + RANGE.to) { PREFETCHED = RANGE.from + RANGE.to; prefetch(); } }
  catch (e) { if (!stale(tok)) el.innerHTML = `<div class="panel empty-note" style="color:var(--bad)">โหลดไม่สำเร็จ: ${esc(e.message)}</div>`; }
}
// ===== เมนูซ้าย + แถบบน แบบ Deesay: โลโก้ + ชื่อรอง + ปุ่มย่อเมนู · การ์ดสถานะข้อมูลท้ายเมนู · ปุ่ม Updated ข้างชื่อหน้า =====
const PAGE_SUB = { today: 'ออเดอร์ที่แพ็กแต่ละวัน แบ่งรอบตามเวลาสั่งซื้อ · กรองสถานะ · ดูย้อนหลังได้', overview: 'ยอดขาย = ออเดอร์ที่ส่งสำเร็จ · นับตามวันที่สั่งซื้อ', creators: 'ยอดขายผ่าน Creator · ส่งสำเร็จ · กดชื่อเพื่อดูรายละเอียด', products: 'ของที่ออกจากคลัง · นับตามวันที่ส่ง',
  items: 'ยอดแยกรายสินค้า + เงินที่ได้รับจริง · สำหรับบัญชี', stock: 'คงเหลือ = ตั้งต้น + รับเข้า − ส่งออก · ราคา RSP', money: 'ตามรายงานรับเงิน · นับตามวันที่เงินเข้า', upload: 'ไฟล์คำสั่งซื้อ + รายงานรับเงิน จาก TikTok Seller Center' };
const APP_NAME = (window.APP && APP.NAME) || 'ระบบวิเคราะห์ยอดขาย', APP_SUB = (window.APP && APP.SUBTITLE) || 'Sales & Marketing';
document.title = APP_NAME;
document.querySelector('.sb-brand').innerHTML = `<span class="sb-logo"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-9"/></svg></span>
  <span class="sb-name"><b id="appName">${esc(APP_NAME)}</b><small>${esc(APP_SUB)}</small></span>
  <button type="button" class="sb-mini-btn" id="sbMini" aria-label="ย่อ / ขยายเมนู" data-tip="ย่อ / ขยายเมนู"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/></svg></button>`;
const NAV_ICON = { today: 'M9 3h6v3H9zM7 4.5H5V21h14V4.5h-2M8.5 13.5l2.5 2.5 4.5-4.5', overview: 'M4 13h6V4H4zM14 20h6v-9h-6zM14 4h6v4h-6zM4 20h6v-3H4z', creators: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', products: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  items: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3', stock: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', money: 'M3 7h18v12H3zM3 11h18M7 15h3', upload: 'M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3' };
document.getElementById('nav').innerHTML = PAGES.map(([id, n]) => `<a href="#${id}" data-p="${id}" aria-label="${n}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${NAV_ICON[id] || ''}"/></svg><span>${n}</span></a>`).join('');
// ท้ายเมนู: การ์ดสถานะข้อมูล + ปุ่มโหมด / ออก (ไอคอน)
const foot = document.querySelector('.sb-foot');
foot.insertAdjacentHTML('beforebegin', '<div class="sb-status" id="sbStatus"><i></i><div><b>กำลังตรวจข้อมูล…</b><small>&nbsp;</small></div></div>');
foot.innerHTML = `<button type="button" class="sb-btn" id="btnTheme" data-tip="สลับโหมดสว่าง / มืด"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg><span>โหมด</span></button>
  <button type="button" class="sb-btn" id="btnOut" data-tip="ออกจากระบบ"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/></svg><span>ออก</span></button>`;
document.getElementById('btnTheme').onclick = toggleTheme;
if (!(window.APP && APP.SHARED_LOGIN_EMAIL)) document.getElementById('btnOut').style.display = 'none';
else document.getElementById('btnOut').onclick = async () => { await IDB.clear(); DB.signOut(); };   // ออกจากระบบ = ล้างข้อมูลที่จำไว้ในเครื่องด้วย
// ย่อเมนูเหลือไอคอน (จำไว้ในเครื่อง)
const setMini = on => { document.body.classList.toggle('sb-mini', on); document.querySelectorAll('#nav a').forEach(a => on ? a.dataset.tip = a.getAttribute('aria-label') : delete a.dataset.tip);   // ย่อแล้วชี้ไอคอนเห็นชื่อเมนู
  try { localStorage.setItem('sbMini', on ? '1' : ''); } catch (e) {} pinSoon(); Object.values(CHARTS).forEach(c => c && c.resize && setTimeout(() => c.resize(), 220)); };
try { if (localStorage.getItem('sbMini')) setMini(true); } catch (e) {}
document.getElementById('sbMini').onclick = () => setMini(!document.body.classList.contains('sb-mini'));
// แถบบน: ปุ่มสถานะ "Updated HH:MM" ข้างชื่อหน้า
document.getElementById('pageSub').insertAdjacentHTML('afterend', '<span class="pg-note" id="pageNote" hidden></span>');

// สถานะข้อมูล: อ่านจากประวัติการอัปโหลด → ข้อมูลถึงวันไหน / อัปโหลดล่าสุดเมื่อไร
let FRESH = null;
const dShortY = s => { const d = pDate(String(s).slice(0, 10)); return `${d.getDate()} ${TH_M[d.getMonth()]} ${String(d.getFullYear() + 543).slice(2)}`; };
async function loadFreshness(force) {
  if (FRESH && !force) return drawFreshness();
  const [U, R] = await Promise.all([DB.select('uploads', 'kind, date_to, uploaded_at', q => q.order('uploaded_at', { ascending: false }).limit(500)).catch(() => null),
    DB.select('v_sales_refresh', '*').catch(() => [])]);
  if (!U) return;
  const maxTo = k => U.filter(u => u.kind === k && u.date_to).map(u => String(u.date_to).slice(0, 10)).sort().pop() || null;
  const was = FRESH && FRESH.ref && FRESH.ref.pending;
  FRESH = { last: U[0] ? U[0].uploaded_at : null, orders: maxTo('orders'), income: maxTo('settlement'), ref: R[0] || null }; drawFreshness();
  // ระหว่างฐานข้อมูลคำนวณตัวเลขใหม่ (cron ทุก 1 นาที): เช็คซ้ำทุก 15 วินาที · เสร็จแล้วล้างแคชและวาดหน้าปัจจุบันใหม่ให้เอง
  clearTimeout(loadFreshness.t);
  if (FRESH.ref && FRESH.ref.pending) loadFreshness.t = setTimeout(() => loadFreshness(true), 15000);
  else if (was) { clearCache(); redrawSoon(); }   // ไม่วาดทับถ้ากำลังกรอกข้อมูลค้างอยู่
}
// มีคนอื่นบันทึก / อัปโหลด (บัญชีอื่น เครื่องอื่น): เช็คทุก 1 นาที และทุกครั้งที่กลับมาที่แท็บนี้ → เจอข้อมูลใหม่ ล้างของที่จำไว้แล้ววาดหน้าใหม่เอง
async function pollChanges() {
  if (document.hidden || !FRESH) return;
  const before = FRESH.ref ? FRESH.ref.changed_at : null;
  await loadFreshness(true).catch(() => {});
  const after = FRESH && FRESH.ref ? FRESH.ref.changed_at : null;
  if (after && before && new Date(after) > new Date(before)) { clearCache(); redrawSoon(); }
}
setInterval(pollChanges, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pollChanges(); });
// รอจนตัวเลขทุกหน้าอัปเดตเสร็จ (ใช้หลังอัปโหลด) · คืนค่า true = เสร็จ หรือข้อความบอกปัญหา
async function waitSales(onTick) {
  const t0 = Date.now();
  for (;;) {
    const R = await DB.select('v_sales_refresh', '*').catch(() => null);
    if (!R) { try { await DB.rpc('refresh_sales'); return true; } catch (e) { return 'อัปเดตตัวเลขไม่สำเร็จ: ' + e.message; } }   // ยังไม่ได้รัน SQL 13: สั่งเองแบบเดิม
    const r = R[0] || {};
    if (!r.pending) return true;
    if (r.error && r.tried_at && new Date(r.tried_at) >= new Date(r.changed_at)) return 'อัปเดตตัวเลขไม่สำเร็จ ระบบจะลองใหม่เองใน 10 นาที — ถ้ายังไม่หาย แจ้งผู้ดูแลระบบ (' + r.error + ')';
    const sec = Math.round((Date.now() - t0) / 1000);
    if (sec > 600) return 'ยังคำนวณไม่เสร็จ ระบบจะอัปเดตให้เอง ตัวเลขจะเปลี่ยนเองเมื่อเสร็จ';
    if (onTick) onTick(`กำลังคำนวณ… ${sec < 60 ? sec + ' วินาที' : Math.floor(sec / 60) + ' นาที ' + (sec % 60) + ' วินาที'} (ปกติ 1–2 นาที · ปิดหน้านี้ได้ ระบบทำต่อเอง)`);
    await new Promise(res => setTimeout(res, 5000));
  }
}
function drawFreshness() {
  if (!FRESH) return;
  const box = document.getElementById('sbStatus'), note = document.getElementById('pageNote');
  if (!FRESH.last) { box.className = 'sb-status off'; box.innerHTML = '<i></i><div><b>ยังไม่มีข้อมูล</b><small>อัปโหลดไฟล์ที่เมนูอัปโหลด</small></div>'; note.hidden = true; return; }
  const last = new Date(FRESH.last), today = ymd(new Date()), lastDay = ymd(last), hm = last.toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
  const age = Math.round((pDate(today) - pDate(lastDay)) / 864e5), fresh = age <= 2;
  const info = `อัปโหลดล่าสุด ${dLong(lastDay)} ${hm}\nคำสั่งซื้อถึง ${FRESH.orders ? dLong(FRESH.orders) : '—'}\nรายงานรับเงินถึง ${FRESH.income ? dLong(FRESH.income) : '—'}`;
  const rf = FRESH.ref, busy = rf && rf.pending, failed = busy && rf.error;
  if (busy) {
    const t = failed ? 'อัปเดตตัวเลขไม่สำเร็จ' : 'กำลังอัปเดตตัวเลข', sub = failed ? 'ระบบจะลองใหม่เอง' : 'ใช้ข้อมูลใหม่ใน 1–2 นาที';
    const tip = (failed ? `รอบล่าสุดคำนวณไม่สำเร็จ ระบบจะลองใหม่ทุก 10 นาที\n${rf.error}\nถ้าค้างนาน แจ้งผู้ดูแลระบบ` : 'มีข้อมูลใหม่ ฐานข้อมูลกำลังคำนวณตัวเลขทุกหน้า\nระหว่างนี้ตัวเลขบางหน้ายังเป็นของรอบก่อน · เสร็จแล้วหน้าจะอัปเดตเอง') + '\n\n' + info;
    box.className = 'sb-status ' + (failed ? 'bad' : 'busy'); box.dataset.tip = tip; box.innerHTML = `<i></i><div><b>${t}</b><small>${sub}</small></div>`;
    note.hidden = false; note.className = 'pg-note ' + (failed ? 'bad' : 'busy'); note.dataset.tip = tip; note.innerHTML = `<i></i>${t}…`;
    return;
  }
  box.className = 'sb-status' + (fresh ? '' : ' old'); box.dataset.tip = info;
  box.innerHTML = `<i></i><div><b>${fresh ? 'ข้อมูลอัปเดตแล้ว' : `อัปโหลดล่าสุด ${age} วันก่อน`}</b><small>คำสั่งซื้อถึง ${FRESH.orders ? dShortY(FRESH.orders) : '—'}</small></div>`;
  note.hidden = false; note.className = 'pg-note' + (fresh ? '' : ' old'); note.dataset.tip = info;
  note.innerHTML = `<i></i>Updated ${lastDay === today ? hm : dTh(lastDay) + ' ' + hm}`;
}
initRange(); window.addEventListener('hashchange', () => route()); DB.ready.then(() => { route(); loadFreshness(); });
