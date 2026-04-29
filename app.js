'use strict';

// ── CONFIG ──────────────────────────────────────────────────────────────────
const ACHIEVEMENTS = [
  { id:'first',   emoji:'🌱', name:'迈出第一步', desc:'完成第一次记录',           check: d => d.records.length >= 1 },
  { id:'week',    emoji:'🔥', name:'热身完成',   desc:'连续打卡 7 天',             check: d => getStreak(d) >= 7 },
  { id:'habit',   emoji:'💪', name:'习惯养成',   desc:'连续打卡 21 天',            check: d => getStreak(d) >= 21 },
  { id:'month',   emoji:'🏅', name:'坚持一个月', desc:'连续打卡 30 天',            check: d => getStreak(d) >= 30 },
  { id:'plateau', emoji:'🧘', name:'平台期勇士', desc:'经历平台期后体重下降',      check: d => d.achievements.plateauWarrior },
  { id:'goal',    emoji:'🎯', name:'达标！',     desc:'体重达到目标值',            check: d => { const r=lastWeight(d); return r && d.settings.targetWeight && r <= d.settings.targetWeight; } },
  { id:'5kg',     emoji:'📉', name:'减掉 5kg',   desc:'累计减重 5kg',              check: d => { const r=lastWeight(d); return r && d.settings.startWeight && (d.settings.startWeight - r) >= 5; } },
];

const PLATEAU_MSGS = [
  '身体正在重新校准，脂肪分解的热量正悄悄消耗中 🔥',
  '这几天体重稳定，说明你的生活方式已经养成习惯了！',
  '科学证明：平台期是减脂必经阶段，坚持的人才能看到下一次下降',
  '体重秤看不到的：你的肌肉在增加，体脂率在下降',
  '大树在春天之前，整个冬天都在扎根 🌳',
  '最难熬的时候放弃，最可惜。再坚持一周，给自己一个机会',
  '你已经连续记录了好多天，这本身就是了不起的事',
  '平台期的你比三个月前的你健康多了，只是体重秤还没追上来',
  '千里之行，始于足下。今天的坚持，是明天突破的积累',
  '每一次记录，都是对自己的一次承诺兑现 💙',
];

// ── DATA ─────────────────────────────────────────────────────────────────────
function defaultData() {
  return {
    records: [],
    settings: { name:'', startWeight:0, targetWeight:0, morningTime:'07:00', eveningTime:'21:00', notificationsEnabled:false },
    achievements: { unlocked:[], plateauWarrior:false }
  };
}
function loadData() {
  try { return JSON.parse(localStorage.getItem('wm_data')) || defaultData(); }
  catch { return defaultData(); }
}
function saveData(d) { localStorage.setItem('wm_data', JSON.stringify(d)); }

// ── HELPERS ──────────────────────────────────────────────────────────────────
function today() { return new Date().toISOString().slice(0,10); }
function fmt(n) { return n == null ? '--' : parseFloat(n).toFixed(1); }

function lastWeight(d) {
  if (!d.records.length) return null;
  return d.records[d.records.length-1].weight;
}

function getStreak(d) {
  if (!d.records.length) return 0;
  const days = [...new Set(d.records.map(r=>r.date))].sort().reverse();
  let streak = 0, cur = new Date(today());
  for (const day of days) {
    const diff = Math.round((cur - new Date(day)) / 86400000);
    if (diff > 1) break;
    if (diff <= 1) { streak++; cur = new Date(day); }
  }
  return streak;
}

function todayRecords(d) {
  const t = today();
  return { morning: d.records.find(r=>r.date===t && r.session==='morning'),
           evening: d.records.find(r=>r.date===t && r.session==='evening') };
}

function inPlateau(d) {
  if (d.records.length < 7) return false;
  const last7 = d.records.slice(-14).filter(r=>r.date >= getDateMinus(7));
  if (last7.length < 7) return false;
  const weights = last7.map(r=>r.weight);
  return (Math.max(...weights) - Math.min(...weights)) < 0.3;
}

function getDateMinus(days) {
  const d = new Date(); d.setDate(d.getDate()-days);
  return d.toISOString().slice(0,10);
}

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return '夜深了 🌙';
  if (h < 12) return '早上好 ☀️';
  if (h < 18) return '下午好 ☁️';
  return '晚上好 🌙';
}

// ── STATE ────────────────────────────────────────────────────────────────────
let data = loadData();
let currentPage = 'home';
let currentSession = 'morning';
let miniChart = null, mainChart = null, mainChartRange = 7;

// ── INIT ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
  if (!data.settings.name) { showScreen('onboarding'); } else { showScreen('main'); renderAll(); }
  bindEvents();
});

function showScreen(name) {
  document.getElementById('onboarding').classList.toggle('hidden', name !== 'onboarding');
  document.getElementById('main').classList.toggle('hidden', name !== 'main');
}

// ── EVENTS ───────────────────────────────────────────────────────────────────
function bindEvents() {
  // Onboarding
  document.getElementById('ob-start-btn').onclick = handleOnboard;

  // Nav
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.onclick = () => navigateTo(btn.dataset.page);
  });

  // Record modal
  document.getElementById('record-btn').onclick = openModal;
  document.getElementById('modal-close').onclick = closeModal;
  document.getElementById('overlay').onclick = e => { if(e.target===document.getElementById('overlay')) closeModal(); };
  document.querySelectorAll('.sess-tab').forEach(t => {
    t.onclick = () => { currentSession = t.dataset.session; document.querySelectorAll('.sess-tab').forEach(x=>x.classList.remove('active')); t.classList.add('active'); updateLastRec(); };
  });
  document.getElementById('w-minus').onclick = () => adjustWeight(-0.1);
  document.getElementById('w-plus').onclick  = () => adjustWeight(0.1);
  document.getElementById('submit-btn').onclick = submitWeight;
  document.getElementById('w-input').addEventListener('keydown', e => { if(e.key==='Enter') submitWeight(); });

  // Chart range
  document.querySelectorAll('.range-tab').forEach(t => {
    t.onclick = () => { mainChartRange = parseInt(t.dataset.range)||0; document.querySelectorAll('.range-tab').forEach(x=>x.classList.remove('active')); t.classList.add('active'); renderMainChart(); };
  });

  // Settings
  document.getElementById('save-btn').onclick = saveSettings;
  document.getElementById('export-btn').onclick = exportCSV;
  document.getElementById('clear-btn').onclick = clearData;
  document.getElementById('notif-btn').onclick = requestNotif;
}

function handleOnboard() {
  const name = document.getElementById('ob-name').value.trim() || '朋友';
  const start = parseFloat(document.getElementById('ob-start').value);
  const target = parseFloat(document.getElementById('ob-target').value);
  if (!start || !target) { alert('请填写体重信息'); return; }
  data.settings.name = name;
  data.settings.startWeight = start;
  data.settings.targetWeight = target;
  saveData(data);
  showScreen('main');
  renderAll();
}

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-'+page).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page===page));
  if (page==='chart') renderMainChart();
  if (page==='calendar') renderCalendar();
  if (page==='achievements') renderAchievements();
  if (page==='settings') loadSettings();
}

// ── HOME ─────────────────────────────────────────────────────────────────────
function renderAll() {
  const s = data.settings;
  const rec = todayRecords(data);
  const last = lastWeight(data);
  const streak = getStreak(data);

  document.getElementById('greeting').textContent = greeting();
  document.getElementById('username').textContent = s.name || '朋友';

  // Today slots
  renderSlot('morning', rec.morning);
  renderSlot('evening', rec.evening);

  // Stats
  document.getElementById('stat-current').textContent = last ? fmt(last) : '--';
  const change = last && s.startWeight ? (last - s.startWeight) : null;
  const changeEl = document.getElementById('stat-change');
  changeEl.textContent = change != null ? (change>=0?'+':'')+fmt(change) : '--';
  changeEl.className = 'stat-num' + (change==null?'': change<0?' positive':change>0?' negative':'');
  document.getElementById('stat-streak').textContent = streak;
  const toTarget = last && s.targetWeight ? (last - s.targetWeight) : null;
  document.getElementById('stat-target').textContent = toTarget != null ? fmt(Math.abs(toTarget)) : '--';

  // Plateau
  const plateau = inPlateau(data);
  const pc = document.getElementById('plateau-card');
  pc.classList.toggle('hidden', !plateau);
  if (plateau) document.getElementById('plateau-text').textContent = PLATEAU_MSGS[Math.floor(Math.random()*PLATEAU_MSGS.length)];

  // Weekly trend badge
  renderWeeklyTrend();
  renderMiniChart();
  checkAchievements();
}

function renderSlot(session, rec) {
  const valEl = document.getElementById(session+'-val');
  const badgeEl = document.getElementById(session+'-badge');
  const slotEl = document.getElementById('slot-'+session);
  if (rec) {
    valEl.textContent = fmt(rec.weight)+' kg';
    badgeEl.textContent = '已记录 ✓'; badgeEl.className = 'slot-badge done';
    slotEl.style.opacity = '1';
  } else {
    const h = new Date().getHours();
    const isPast = session==='morning' ? h>=12 : h>=23;
    valEl.textContent = '未记录';
    if (isPast) { badgeEl.textContent='已错过'; badgeEl.className='slot-badge missed'; }
    else { badgeEl.textContent='待记录'; badgeEl.className='slot-badge pending'; }
    slotEl.style.opacity = isPast ? '0.6':'1';
  }
}

function renderWeeklyTrend() {
  const badge = document.getElementById('weekly-trend');
  const recs = data.records.filter(r=>r.date>=getDateMinus(7));
  if (recs.length < 2) { badge.textContent=''; return; }
  const first = recs[0].weight, last2 = recs[recs.length-1].weight;
  const diff = last2 - first;
  if (diff < -0.05) { badge.textContent='↓ '+fmt(Math.abs(diff))+'kg'; badge.className='trend-badge down'; }
  else if (diff > 0.05) { badge.textContent='↑ '+fmt(diff)+'kg'; badge.className='trend-badge up'; }
  else { badge.textContent='持平'; badge.className='trend-badge flat'; }
}

function renderMiniChart() {
  const recs = data.records.filter(r=>r.date>=getDateMinus(7));
  const noData = document.getElementById('mini-no-data');
  const wrap = document.querySelector('.mini-chart-wrap');
  if (recs.length < 2) { noData.classList.remove('hidden'); wrap.style.display='none'; return; }
  noData.classList.add('hidden'); wrap.style.display='block';
  const ctx = document.getElementById('mini-chart').getContext('2d');
  if (miniChart) miniChart.destroy();
  const labels = recs.map(r=>r.date.slice(5));
  const vals = recs.map(r=>r.weight);
  miniChart = new Chart(ctx, {
    type:'line',
    data:{ labels, datasets:[{ data:vals, borderColor:'#6366f1', borderWidth:2, pointRadius:0, tension:0.4, fill:true, backgroundColor:'rgba(99,102,241,0.1)' }] },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false},tooltip:{enabled:false}}, scales:{ x:{display:false}, y:{display:false} }, animation:{duration:600} }
  });
}

// ── RECORD MODAL ─────────────────────────────────────────────────────────────
function openModal() {
  const h = new Date().getHours();
  currentSession = h >= 12 ? 'evening' : 'morning';
  document.querySelectorAll('.sess-tab').forEach(t=>{ t.classList.toggle('active', t.dataset.session===currentSession); });
  const last = lastWeight(data);
  if (last) document.getElementById('w-input').value = fmt(last);
  document.getElementById('overlay').classList.remove('hidden');
  updateLastRec();
  setTimeout(()=>document.getElementById('w-input').focus(), 100);
}
function closeModal() { document.getElementById('overlay').classList.add('hidden'); }
function adjustWeight(delta) {
  const el = document.getElementById('w-input');
  const val = parseFloat(el.value)||0;
  el.value = Math.max(30, Math.min(300, val+delta)).toFixed(1);
}
function updateLastRec() {
  const t = today();
  const prev = data.records.find(r=>r.date===t && r.session===currentSession);
  const el = document.getElementById('last-rec');
  if (prev) el.textContent = `今天${currentSession==='morning'?'早晨':'晚间'}已记录 ${fmt(prev.weight)} kg，提交将覆盖`;
  else { const last = lastWeight(data); el.textContent = last ? `上次记录：${fmt(last)} kg` : '首次记录，加油！'; }
}

function submitWeight() {
  const w = parseFloat(document.getElementById('w-input').value);
  if (!w || w<30 || w>300) { alert('请输入有效体重 (30-300 kg)'); return; }
  const t = today();
  const prevLast = lastWeight(data);
  const wasInPlateau = inPlateau(data);

  // Remove existing same-session record
  data.records = data.records.filter(r=>!(r.date===t && r.session===currentSession));
  data.records.push({ date:t, session:currentSession, weight:w, timestamp:Date.now() });
  data.records.sort((a,b)=>a.timestamp-b.timestamp);

  // Plateau warrior check
  if (wasInPlateau && prevLast && w < prevLast - 0.1) data.achievements.plateauWarrior = true;

  saveData(data);
  closeModal();
  renderAll();
  showFeedback(w, prevLast);
  checkAchievements();
}

function showFeedback(w, prev) {
  let emoji='💪', msg='';
  const allLow = data.records.map(r=>r.weight);
  const isNewLow = w < Math.min(...allLow.slice(0,-1)||[Infinity]);

  if (isNewLow && data.records.length > 1) { emoji='🎉'; msg='历史新低！这是你坚持的证明！'; }
  else if (!prev) { emoji='🌱'; msg='第一次记录成功！旅程开始了 💙'; }
  else {
    const diff = w - prev;
    if (diff <= -0.1) { emoji='💪'; msg=`下降了 ${fmt(Math.abs(diff))} kg！身体在悄悄改变`; }
    else if (diff >= 0.1) { emoji='✨'; msg='上涨了一点，很正常！水分和食物都会有影响，明天继续'; }
    else { emoji='🌱'; msg='今天持平，稳住就是胜利！'; }
  }

  const streak = getStreak(data);
  if ([7,14,21,30,60,100].includes(streak)) { emoji='🏆'; msg=`打卡 ${streak} 天！你已经超越了大多数人 🔥`; fireworks(); }

  const toast = document.getElementById('toast');
  document.getElementById('toast-emoji').textContent = emoji;
  document.getElementById('toast-msg').textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(()=>toast.classList.add('hidden'), 3500);
}

function fireworks() {
  if (typeof confetti === 'undefined') return;
  confetti({ particleCount:100, spread:70, origin:{y:0.6}, colors:['#6366f1','#8b5cf6','#34d399','#f97316'] });
}

// ── MAIN CHART ───────────────────────────────────────────────────────────────
function renderMainChart() {
  let recs = [...data.records];
  if (mainChartRange > 0) recs = recs.filter(r=>r.date>=getDateMinus(mainChartRange));
  const noData = document.getElementById('chart-no-data');
  if (recs.length < 2) { noData.classList.remove('hidden'); clearChartStats(); return; }
  noData.classList.add('hidden');

  // Group by date, average
  const byDate = {};
  recs.forEach(r=>{ if(!byDate[r.date]) byDate[r.date]=[]; byDate[r.date].push(r.weight); });
  const labels = Object.keys(byDate).sort();
  const vals = labels.map(d=>{ const a=byDate[d]; return a.reduce((s,v)=>s+v,0)/a.length; });

  const ctx = document.getElementById('main-chart').getContext('2d');
  if (mainChart) mainChart.destroy();
  const target = data.settings.targetWeight;
  const datasets = [{ label:'体重', data:vals, borderColor:'#6366f1', backgroundColor:'rgba(99,102,241,0.1)', borderWidth:2.5, pointRadius:4, pointBackgroundColor:'#6366f1', tension:0.4, fill:true }];
  if (target) datasets.push({ label:'目标', data:labels.map(()=>target), borderColor:'rgba(52,211,153,0.5)', borderWidth:1.5, borderDash:[6,4], pointRadius:0, fill:false });

  mainChart = new Chart(ctx, {
    type:'line', data:{ labels:labels.map(l=>l.slice(5)), datasets },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label:ctx=>`${fmt(ctx.raw)} kg` } } }, scales:{ x:{ grid:{color:'rgba(255,255,255,0.05)'}, ticks:{color:'#475569',maxTicksLimit:7} }, y:{ grid:{color:'rgba(255,255,255,0.05)'}, ticks:{color:'#475569', callback:v=>v+' kg'} } }, animation:{duration:600} }
  });

  const max=Math.max(...vals), min=Math.min(...vals), avg=vals.reduce((a,b)=>a+b,0)/vals.length;
  document.getElementById('cs-max').textContent = fmt(max)+' kg';
  document.getElementById('cs-min').textContent = fmt(min)+' kg';
  document.getElementById('cs-avg').textContent = fmt(avg)+' kg';
  const chg = vals[vals.length-1]-vals[0];
  const chgEl = document.getElementById('cs-change');
  chgEl.textContent = (chg>=0?'+':'')+fmt(chg)+' kg';
  chgEl.style.color = chg<0?'var(--green)':chg>0?'var(--red)':'var(--text2)';
}
function clearChartStats() {
  ['cs-max','cs-min','cs-avg','cs-change'].forEach(id=>{ document.getElementById(id).textContent='--'; document.getElementById(id).style.color=''; });
}

// ── CALENDAR ─────────────────────────────────────────────────────────────────
function renderCalendar() {
  const wrap = document.getElementById('cal-wrap');
  const recDates = {};
  data.records.forEach(r=>{ recDates[r.date]=(recDates[r.date]||0)+1; });
  const t = today();
  const end = new Date(t);
  const start = new Date(t); start.setDate(start.getDate()-89);
  // Align to Sunday
  while (start.getDay()!==0) start.setDate(start.getDate()-1);

  let cols = [], col = [];
  let cur = new Date(start);
  while (cur <= end) {
    const ds = cur.toISOString().slice(0,10);
    const cnt = Math.min(recDates[ds]||0,2);
    const cell = document.createElement('div');
    cell.className = `cal-cell d${cnt}${ds===t?' today':''}`;
    cell.title = ds + (cnt?` (${cnt}次)`:'');
    col.push(cell);
    if (cur.getDay()===6 || cur.toDateString()===end.toDateString()) { const c=document.createElement('div'); c.className='cal-col'; col.forEach(el=>c.appendChild(el)); cols.push(c); col=[]; }
    cur.setDate(cur.getDate()+1);
  }
  const grid = document.createElement('div'); grid.className='cal-grid';
  cols.forEach(c=>grid.appendChild(c));
  wrap.innerHTML=''; wrap.appendChild(grid);
  document.getElementById('cal-streak').textContent = getStreak(data);
}

// ── ACHIEVEMENTS ─────────────────────────────────────────────────────────────
function checkAchievements() {
  ACHIEVEMENTS.forEach(a=>{ if(!data.achievements.unlocked.includes(a.id) && a.check(data)) { data.achievements.unlocked.push(a.id); saveData(data); } });
}
function renderAchievements() {
  checkAchievements();
  const grid = document.getElementById('ach-grid'); grid.innerHTML='';
  ACHIEVEMENTS.forEach(a=>{
    const unlocked = data.achievements.unlocked.includes(a.id);
    const card = document.createElement('div');
    card.className = `ach-card ${unlocked?'unlocked':'locked'}`;
    card.innerHTML = `<div class="ach-emoji">${a.emoji}</div><div class="ach-name">${a.name}</div><div class="ach-desc">${a.desc}</div>${unlocked?'<div style="font-size:11px;color:var(--green)">已解锁 ✓</div>':''}`;
    grid.appendChild(card);
  });
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────
function loadSettings() {
  const s = data.settings;
  document.getElementById('set-name').value = s.name||'';
  document.getElementById('set-start').value = s.startWeight||'';
  document.getElementById('set-target').value = s.targetWeight||'';
  document.getElementById('set-morning').value = s.morningTime||'07:00';
  document.getElementById('set-evening').value = s.eveningTime||'21:00';
  document.getElementById('set-notif').checked = s.notificationsEnabled||false;
}
function saveSettings() {
  data.settings.name = document.getElementById('set-name').value.trim()||'朋友';
  data.settings.startWeight = parseFloat(document.getElementById('set-start').value)||0;
  data.settings.targetWeight = parseFloat(document.getElementById('set-target').value)||0;
  data.settings.morningTime = document.getElementById('set-morning').value||'07:00';
  data.settings.eveningTime = document.getElementById('set-evening').value||'21:00';
  data.settings.notificationsEnabled = document.getElementById('set-notif').checked;
  saveData(data); renderAll();
  showToastMsg('设置已保存 ✓','✅');
  if (data.settings.notificationsEnabled) scheduleNotifications();
}
function showToastMsg(msg, emoji='✅') {
  document.getElementById('toast-emoji').textContent=emoji;
  document.getElementById('toast-msg').textContent=msg;
  const t=document.getElementById('toast'); t.classList.remove('hidden');
  setTimeout(()=>t.classList.add('hidden'),2500);
}

function exportCSV() {
  const rows = [['日期','时段','体重(kg)'], ...data.records.map(r=>[r.date, r.session==='morning'?'早晨':'晚间', r.weight])];
  const csv = rows.map(r=>r.join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,\uFEFF'+encodeURIComponent(csv);
  a.download = '体重记录.csv'; a.click();
}
function clearData() {
  if (!confirm('确定要清空所有数据吗？此操作不可恢复！')) return;
  if (!confirm('再次确认：清空全部体重记录和成就？')) return;
  localStorage.removeItem('wm_data');
  data = defaultData(); showScreen('onboarding');
}

// ── NOTIFICATIONS ─────────────────────────────────────────────────────────────
async function requestNotif() {
  if (!('Notification' in window)) { alert('您的浏览器不支持通知'); return; }
  const perm = await Notification.requestPermission();
  if (perm==='granted') { data.settings.notificationsEnabled=true; saveData(data); showToastMsg('提醒已开启 🔔','🔔'); scheduleNotifications(); }
  else { alert('请在浏览器设置中允许通知权限'); }
}
function scheduleNotifications() {
  if (!('Notification' in window) || Notification.permission!=='granted') return;
  const checkAndNotify = () => {
    const h=new Date().getHours(), m=new Date().getMinutes();
    const [mh,mm]=data.settings.morningTime.split(':').map(Number);
    const [eh,em]=data.settings.eveningTime.split(':').map(Number);
    const rec=todayRecords(data);
    if (h===mh && m===mm && !rec.morning) new Notification('体重管理 ☀️',{body:`早安 ${data.settings.name}！趁着空腹，记录今天的体重吧 💪`});
    if (h===eh && m===em && !rec.evening) new Notification('体重管理 🌙',{body:'今天辛苦了！记录一下晚间体重，为自己鼓掌 🎉'});
  };
  setInterval(checkAndNotify, 60000);
}
