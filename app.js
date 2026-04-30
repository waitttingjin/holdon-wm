'use strict';

// ── IR ADVICE BANK ───────────────────────────────────────────────────────────
const IR_ADVICE = {
  no_data: ['早晚各记录一次后，这里会分析你的饮食对血糖的影响 💡'],
  excellent: [
    '今天早晚差值很小，饮食对胰岛素非常友好！💪 低碳策略正在起效',
    '差值控制很好！这说明你的进食方式非常有利于改善胰岛素敏感性 💪',
    '结合有氧运动和力量训练，效果会更好。你现在走在正确的路上！',
  ],
  normal: [
    '差值在正常范围。小技巧：进食顺序「蔬菜→蛋白质→碳水」可降低餐后血糖 30%',
    '可以尝试将晚餐精制碳水换成杂粮或根茎类，血糖更平稳、赴资更明显！',
  ],
  high: [
    '差值偏高，可能吃了较多高GI食物。餐后散步 15 分钟有助消耗血糖峰值 🚶',
    '建议减少：白米面条面包含糖饮料。换成：燕麦、杂粮饭、藜麦、红薯，血糖更平稳',
    '168 间歇性断食（16小时空腹）对改善胰岛素敏感性有显著效果，可以尝试',
  ],
  very_high: [
    '差值明显偏高。明天尝试轻断食或低碳餐，给身体一个重置的机会 🔄',
    '血糖控制三步走：①先吃纤维和蛋白质 ②最后吃碳水 ③餐后轻度运动',
    '对胰岛素抗性最有效的食物：鸡蛋、深色蔬菜、坚果、牛油果、橄榄油，建议优先选择',
  ],
};

// ── CONFIG ──────────────────────────────────────────────────────────────────
// rarity: common | uncommon | rare | epic | legendary
const ACHIEVEMENTS = [
  { id:'first',   emoji:'🌱', name:'破土而出',     rarity:'common',    desc:'完成第一次记录',         story:'万丈高楼平地起，一切都从这一步开始。',            check: d => d.records.length >= 1 },
  { id:'day3',    emoji:'⚡', name:'三天不打鱼',    rarity:'common',    desc:'连续记录 3 天',          story:'已经超过 80% 的人了——大多数人第二天就放弃了。',  check: d => getStreak(d) >= 3 },
  { id:'week',    emoji:'🔥', name:'热血七天',      rarity:'uncommon',  desc:'连续打卡 7 天',          story:'一周坚持！习惯的种子正在你身体里悄悄生根。',      check: d => getStreak(d) >= 7 },
  { id:'dual10',  emoji:'🌗', name:'晨昏守护者',    rarity:'uncommon',  desc:'完成 10 次早+晚双次记录', story:'早晚各记一次才能看清胰岛素的全貌，你做到了。',   check: d => { const pairs=[...new Set(d.records.filter(r=>r.session==='morning').map(r=>r.date))].filter(date=>d.records.some(r=>r.date===date&&r.session==='evening')); return pairs.length>=10; } },
  { id:'habit',   emoji:'💪', name:'21天奇迹',      rarity:'rare',      desc:'连续打卡 21 天',         story:'科学证明：21 天可以重塑神经回路。你的大脑变了。', check: d => getStreak(d) >= 21 },
  { id:'month',   emoji:'🏅', name:'月光战士',      rarity:'rare',      desc:'连续打卡 30 天',         story:'30 天，身体已经记住了这个节奏，停不下来了。',    check: d => getStreak(d) >= 30 },
  { id:'5jin',    emoji:'📉', name:'第一桶金',      rarity:'uncommon',  desc:'累计减掉 5 斤',          story:'5 斤！相当于 5 瓶矿泉水，这重量你曾经每天背着。', check: d => { const r=lastWeight(d); return r&&d.settings.startWeight&&(d.settings.startWeight-r)>=2.5; } },
  { id:'10jin',   emoji:'🎯', name:'减脂先锋',      rarity:'rare',      desc:'累计减掉 10 斤',         story:'10 斤脂肪堆起来，比你想象得大得多。',            check: d => { const r=lastWeight(d); return r&&d.settings.startWeight&&(d.settings.startWeight-r)>=5; } },
  { id:'photo',   emoji:'📷', name:'食物侦探',      rarity:'uncommon',  desc:'使用过 AI 食物分析',     story:'用数据驱动饮食决策——你和普通人不一样了。',       check: d => d.achievements.photoAnalyzed },
  { id:'century', emoji:'💯', name:'百次传奇',      rarity:'epic',      desc:'累计记录 100 次',        story:'100 次记录，100 次对自己承诺的兑现。',           check: d => d.records.length >= 100 },
  { id:'plateau', emoji:'🧘', name:'平台期武者',     rarity:'epic',      desc:'穿越平台期后体重下降',    story:'最艰难的时刻没有放弃，这才是真正的强者。',        check: d => d.achievements.plateauWarrior },
  { id:'goal',    emoji:'👑', name:'王者归来',      rarity:'legendary', desc:'体重达到目标值',          story:'你许下的承诺，你亲手兑现了。这是最高荣耀。',      check: d => { const r=lastWeight(d); return r&&d.settings.targetWeight&&r<=d.settings.targetWeight; } },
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
    settings: { name:'', startWeight:0, targetWeight:0, height:0, morningTime:'07:00', eveningTime:'21:00', notificationsEnabled:false, geminiKey:'sk-2e4d9a083b9443c690ffe2006083a4ab' },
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
function toJin(kg) { return kg == null ? null : kg * 2; }   // kg → 斤（显示用）
function fromJin(jin) { return jin / 2; }                   // 斤 → kg（存储用）
function fmtJin(kg) { return kg == null ? '--' : (kg * 2).toFixed(1); } // 直接格式化为斤

// ── BMI / IR HELPERS ─────────────────────────────────────────────────────────
function getBMI(d) {
  const h = d.settings.height, w = lastWeight(d);
  if (!h || !w) return null;
  return parseFloat((w / ((h/100)**2)).toFixed(1));
}
function getBMIInfo(bmi) {
  if (bmi < 18.5) return { label:'偏轻', color:'#007aff' };
  if (bmi < 24)   return { label:'健康', color:'#34c759' };
  if (bmi < 28)   return { label:'超重', color:'#ff9500' };
  return { label:'肥胖', color:'#ff3b30' };
}
function getDailyDeltas(d, days) {
  const cutoff = getDateMinus(days);
  const byDate = {};
  d.records.forEach(r => {
    if (r.date >= cutoff) {
      if (!byDate[r.date]) byDate[r.date] = {};
      byDate[r.date][r.session] = r.weight;
    }
  });
  return Object.entries(byDate).sort().reduce((arr,[,sess]) => {
    if (sess.morning != null && sess.evening != null)
      arr.push(sess.evening - sess.morning);
    return arr;
  }, []);
}
function getIRLevel(deltaKg) {
  const jin = deltaKg * 2;
  if (jin < 2) return 'excellent';
  if (jin < 4) return 'normal';
  if (jin < 6) return 'high';
  return 'very_high';
}

// ── MEAL ADVISOR ──────────────────────────────────────────────────────────────
// 每天根据日期选不同食物（同一天内稳定，第二天换新），支持饮食偏好过滤
function dailyPick(arr, count) {
  const prefs = data.settings.dietaryPrefs || [];
  const filtered = prefs.length
    ? arr.filter(f => !f.avoid || !f.avoid.some(t => prefs.includes(t)))
    : arr;
  const pool = filtered.length ? filtered : arr;
  const d = new Date();
  const seed = d.getFullYear() * 1000 + (d.getMonth() * 31 + d.getDate());
  const start = (seed + mealPickOffset) % pool.length;
  const result = [];
  for (let i = 0; i < Math.min(count, pool.length); i++) {
    result.push(pool[(start + i) % pool.length]);
  }
  return result;
}

function getMealAdvice() {
  const now = new Date();
  const h = now.getHours(), m = now.getMinutes();
  const t = h + m / 60;
  const isWeekend = [0, 6].includes(now.getDay());

  if (t < 5 || t >= 22.5) return {
    icon: '🌙', label: '禁食黄金时段',
    situation: '现在进食会让胰岛素在最不该工作的时候被激活，坚持不吃效果最好。',
    foods: [],
    tip: '喝杯温水或无糖茶 → 距离明早已经不远了，撑住 💪',
    tags: [{ text: '不建议进食', c: 'red' }, { text: '喝水代替', c: 'blue' }]
  };
  if (t < 7) return {
    icon: '🌅', label: '先记体重再吃早饭',
    situation: '充分利用空腹优势：先记录今天的空腹体重，再决定早饭吃什么。',
    foods: [],
    tip: '记完体重再开吃，让数据更准确 📊',
    tags: [{ text: '先记体重', c: 'green' }]
  };

  const breakfastPool = [
    { emoji: '🥚', name: '茶叶蛋 + 无糖豆浆', where: '便利店', ir: '🟢 极友好' },
    { emoji: '🥗', name: '全麦三明治（鸡蛋款）', where: '便利店 / 面包店', ir: '🟢 友好' },
    { emoji: '🍳', name: '荷包蛋 + 纯燕麦粥', where: '自己做 · 10 分钟', ir: '🟢 极友好' },
    { emoji: '🥛', name: '无糖希腊酸奶 + 坚果', where: '超市 / 便利店', ir: '🟢 友好' },
    { emoji: '🫘', name: '豆腐脑（咸味无糖） + 蛋', where: '早餐店', ir: '🟢 友好' },
    { emoji: '🥙', name: '杂粮煎饼（少酱多蛋）', where: '早餐摊', ir: '🟡 控量', avoid: ['pork'] },
    { emoji: '🧆', name: '鸡胸肉饭团 + 黑咖啡', where: '便利店', ir: '🟢 友好' },
    { emoji: '🥜', name: '混合坚果 + 水煮蛋 × 2', where: '便利店', ir: '🟢 极友好' },
  ];
  if (t < 9.5) return {
    icon: '🌅', label: '早餐时间',
    situation: '低 GI 早餐让血糖平稳一整天，避免上午 10 点就饿到发抖。',
    foods: dailyPick(breakfastPool, 3),
    tip: '❌ 避开：白馒头、甜粥、油条、糯米粑',
    tags: [{ text: '蛋白质优先', c: 'green' }, { text: '避免精制碳水', c: 'red' }]
  };

  const amSnackPool = [
    { emoji: '🥜', name: '混合坚果（一小把）', where: '便利店 / 提前自备', ir: '🟢 稳血糖' },
    { emoji: '🍵', name: '无糖绿茶 / 美式咖啡', where: '公司茶水间 / 便利店', ir: '🟢 助代谢' },
    { emoji: '🫐', name: '一小把蓝莓 / 草莓', where: '超市 / 便利店', ir: '🟢 低GI水果' },
    { emoji: '🥛', name: '无糖豆浆一杯', where: '便利店', ir: '🟢 友好' },
  ];
  if (t < 11.5) return {
    icon: '💼', label: '上班中，现在不是饭点',
    situation: '9-11 点是工作效率最高时段，专注工作即可，不用吃东西。',
    foods: dailyPick(amSnackPool, 2),
    tip: '真的饿了再吃坚果，不饿就只喝水',
    tags: [{ text: '多喝水', c: 'blue' }, { text: '远离甜零食', c: 'red' }]
  };

  const lunchWeekdayPool = [
    { emoji: '🥗', name: '沙拉碗（鸡胸肉 / 金枪鱼款）', where: '外卖 · 推荐', ir: '🟢 极友好', avoid: ['seafood'] },
    { emoji: '🍲', name: '麻辣烫（多菜多肉少粉条）', where: '外卖 / 堂食', ir: '🟡 可以', avoid: ['spicy'] },
    { emoji: '🍱', name: '日式鸡胸肉定食 / 便当', where: '外卖', ir: '🟢 友好' },
    { emoji: '🥩', name: '卤味拼盘 + 少量米饭', where: '外卖 / 卤味店', ir: '🟡 可以' },
    { emoji: '🍜', name: '越南河粉（少汤多菜）', where: '外卖 / 堂食', ir: '🟡 可以', avoid: ['beef'] },
    { emoji: '🐔', name: '白切鸡 / 手撕鸡 + 蔬菜', where: '外卖', ir: '🟢 友好' },
    { emoji: '🫕', name: '酸汤肥牛（多菜）', where: '外卖 / 堂食', ir: '🟢 友好', avoid: ['beef','spicy'] },
    { emoji: '🥚', name: '番茄鸡蛋面（全蛋·少面）', where: '外卖 / 面馆', ir: '🟡 可以' },
  ];
  const lunchWeekendPool = [
    { emoji: '🐟', name: '清蒸鱼 + 炒青菜 + 小半碗杂粮饭', where: '自己做 · 20 分钟', ir: '🟢 极友好', avoid: ['seafood'] },
    { emoji: '🥚', name: '番茄炒蛋 + 蒸西兰花', where: '自己做 · 15 分钟', ir: '🟢 友好' },
    { emoji: '🥦', name: '西兰花炒虾仁 + 豆腐汤', where: '自己做 · 20 分钟', ir: '🟢 极友好', avoid: ['seafood'] },
    { emoji: '🥩', name: '水煮牛肉 + 炒时蔬', where: '自己做 · 25 分钟', ir: '🟢 友好', avoid: ['beef','spicy'] },
  ];
  if (t < 13.5) return {
    icon: '🍱', label: '午饭时间！',
    situation: isWeekend ? '周末午饭，自己做是最优解。' : '进食顺序比选什么更重要：蔬菜 → 蛋白质 → 主食。',
    foods: dailyPick(isWeekend ? lunchWeekendPool : lunchWeekdayPool, 3),
    tip: '进食顺序：蔬菜 → 蛋白质 → 米饭，可降低餐后血糖约 30%',
    tags: [{ text: '蔬菜先吃', c: 'green' }, { text: '少糖汁盖饭', c: 'red' }, { text: '避开奶茶', c: 'red' }]
  };

  const pmSnackPool = [
    { emoji: '🥜', name: '坚果（腰果/杏仁，一把）', where: '便利店', ir: '🟢 稳血糖' },
    { emoji: '🥛', name: '无糖希腊酸奶', where: '便利店', ir: '🟢 友好' },
    { emoji: '🫐', name: '低糖水果（草莓/蓝莓）', where: '便利店 / 超市', ir: '🟢 低GI' },
    { emoji: '🍵', name: '无糖奶茶 / 美式咖啡', where: '便利店', ir: '🟢 提神助代谢' },
  ];
  if (t < 17) return {
    icon: '⏰', label: '下午工作中',
    situation: isWeekend ? '周末下午，运动后再吃效果更好。' : '可以开始规划今晚吃什么了。',
    foods: dailyPick(pmSnackPool, 2),
    tip: '提前决定今晚吃什么，比临时点外卖健康很多',
    tags: [{ text: '规划今晚', c: 'blue' }]
  };

  const commutePool = [
    { emoji: '🥚', name: '茶叶蛋 × 2 + 无糖饮料', where: '便利店（路上）', ir: '🟢 友好' },
    { emoji: '🥗', name: '轻食沙拉碗（提前点外卖）', where: '外卖', ir: '🟢 极友好' },
    { emoji: '🍜', name: '越南河粉 / 米粉（少汤多菜）', where: '外卖', ir: '🟡 可以' },
    { emoji: '🍙', name: '三角饭团（控制 1 个）', where: '便利店', ir: '🟡 少量可以' },
    { emoji: '🥛', name: '高蛋白酸奶 + 坚果', where: '便利店', ir: '🟢 友好' },
    { emoji: '🧆', name: '鸡胸肉串 / 卤鸡腿', where: '便利店 / 卤味摊', ir: '🟢 友好' },
  ];
  if (!isWeekend && t < 18) return {
    icon: '🏃', label: '快下班了，路上吃对了',
    situation: '工作日 5-6 点，准备下班或在路上，便利店是你的盟友。',
    foods: dailyPick(commutePool, 3),
    tip: '如果能撑到家再吃，比路上吃更好（肠胃更放松）',
    tags: [{ text: '便利店应急', c: 'orange' }, { text: '到家做更佳', c: 'green' }]
  };

  const dinnerWeekdayPool = [
    { emoji: '🥚', name: '番茄炒蛋 + 炒西兰花（15 min）', where: '自己做', ir: '🟢 极友好' },
    { emoji: '🍲', name: '豆腐汤 + 蒸蛋 + 半碗杂粮饭', where: '自己做', ir: '🟢 友好' },
    { emoji: '🥗', name: '鸡胸肉沙拉碗', where: '外卖备选', ir: '🟢 极友好' },
    { emoji: '🐟', name: '清蒸鲈鱼 + 炒青菜', where: '自己做 · 20 分钟', ir: '🟢 极友好', avoid: ['seafood'] },
    { emoji: '🫕', name: '番茄牛肉汤 + 蔬菜', where: '自己做 · 25 分钟', ir: '🟢 友好', avoid: ['beef'] },
    { emoji: '🥦', name: '清炒西兰花 + 白水煮蛋 × 2', where: '自己做 · 10 分钟', ir: '🟢 极友好' },
  ];
  const dinnerWeekendPool = [
    { emoji: '🐟', name: '清蒸鱼 + 炒时蔬 + 杂粮饭', where: '自己做', ir: '🟢 极友好', avoid: ['seafood'] },
    { emoji: '🥗', name: '牛油果鸡胸肉沙拉', where: '自己做 / 外卖', ir: '🟢 极友好' },
    { emoji: '🥩', name: '香煎牛排 + 水煮蔬菜', where: '自己做', ir: '🟢 极友好', avoid: ['beef'] },
    { emoji: '🍤', name: '白灼虾 + 炒时蔬', where: '自己做', ir: '🟢 极友好', avoid: ['seafood'] },
  ];
  if (t < 19) return {
    icon: '🍳', label: isWeekend ? '最佳进食窗口！' : '刚到家，黄金做饭时机',
    situation: '6-7 点是全天最推荐进食时间，胰岛素敏感性最高。',
    foods: dailyPick(isWeekend ? dinnerWeekendPool : dinnerWeekdayPool, 3),
    tip: '饭后 15 分钟散步，血糖控制效果翻倍！🚶',
    tags: [{ text: '自己做最优', c: 'green' }, { text: '餐后散步', c: 'blue' }]
  };

  const latePool = [
    { emoji: '🥗', name: '轻食沙拉碗（三文鱼 / 鸡胸款）', where: '外卖', ir: '🟢 友好' },
    { emoji: '🍱', name: '日式便当（少饭多菜版）', where: '外卖', ir: '🟡 可以' },
    { emoji: '🥩', name: '卤味 + 少量豆腐', where: '外卖 / 便利店', ir: '🟡 可以' },
    { emoji: '🫘', name: '豆腐脑（无糖）+ 蛋', where: '外卖', ir: '🟢 友好' },
  ];
  if (t < 20) return {
    icon: '🥦', label: '可以吃，以清淡为主',
    situation: '7-8 点吃饭还行，但要以蔬菜 + 蛋白质为主，主食减半。',
    foods: dailyPick(latePool, 2),
    tip: '米饭控制在小半碗，或直接不吃主食',
    tags: [{ text: '蛋白质为主', c: 'green' }, { text: '碳水减半', c: 'orange' }]
  };

  const veryLatePool = [
    { emoji: '🥚', name: '水煮蛋 1-2 个', where: '便利店 / 自己煮', ir: '🟢 最友好' },
    { emoji: '🥛', name: '无糖豆浆 一杯', where: '便利店', ir: '🟢 友好' },
    { emoji: '🫘', name: '少量豆腐脑（无糖）', where: '外卖 / 早餐店', ir: '🟢 友好' },
    { emoji: '🍵', name: '热牛奶一杯（助睡眠）', where: '自己做 / 便利店', ir: '🟢 友好' },
  ];
  if (t < 21) return {
    icon: '🥚', label: '有点晚了，少吃为好',
    situation: '8-9 点进食，胰岛素负担明显增加，能不吃最好。',
    foods: dailyPick(veryLatePool, 2),
    tip: '总量控制在 300 大卡以内，完全不吃更好',
    tags: [{ text: '少量为主', c: 'orange' }, { text: '避免碳水', c: 'red' }]
  };
  return {
    icon: '🚫', label: '建议不要吃了',
    situation: '9 点以后进食，对胰岛素抵抗影响最大，强烈建议忍住。',
    foods: [],
    tip: '距离明天早饭已经不远了！喝杯温水坚持一下，明早体重会更好看 💪',
    tags: [{ text: '喝水代替', c: 'blue' }, { text: '明早见奇迹', c: 'green' }]
  };
}



// Pick index offset (for 换一批 button)
let mealPickOffset = 0;

function renderMealAdvisor() {
  const advice = getMealAdvice();
  const now = new Date();
  const h = now.getHours(), mn = now.getMinutes();
  document.getElementById('ma-time').textContent = `${h}:${String(mn).padStart(2,'0')}`;
  document.getElementById('ma-icon').textContent  = advice.icon;
  document.getElementById('ma-label').textContent = advice.label;
  document.getElementById('ma-advice').textContent = advice.situation || '';
  const tagsEl = document.getElementById('ma-tags');
  let html = '';
  if (advice.foods && advice.foods.length) {
    html += '<div class="ma-foods">';
    advice.foods.forEach(f => {
      html += `<div class="ma-food-item">
        <span class="ma-food-emoji">${f.emoji}</span>
        <div class="ma-food-info">
          <span class="ma-food-name">${f.name}</span>
          <span class="ma-food-where">📍 ${f.where}</span>
          <span class="ma-food-ir">${f.ir}</span>
        </div></div>`;
    });
    html += '</div>';
  }
  if (advice.tip) html += `<div class="ma-tip">${advice.tip}</div>`;
  html += '<div class="ma-tag-row">' + (advice.tags||[]).map(t => `<span class="ma-tag ${t.c}">${t.text}</span>`).join('') + '</div>';
  tagsEl.innerHTML = html;

  // Refresh button
  const refreshBtn = document.getElementById('ma-refresh');
  if (refreshBtn) {
    refreshBtn.onclick = () => {
      mealPickOffset += 3;
      renderMealAdvisor();
    };
  }
}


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
  return (Math.max(...weights) - Math.min(...weights)) < 0.15; // 0.3kg = 0.6斤，阈值对应调整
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
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
    if (!data.settings.name) { showScreen('onboarding'); } else { showScreen('main'); renderAll(); }
    bindEvents();
    setInterval(() => { if (currentPage === 'home') renderMealAdvisor(); }, 5 * 60 * 1000);
  } catch(err) {
    document.body.innerHTML = `<div style="padding:24px;font-family:system-ui;color:red">
      <h2>启动错误</h2><pre style="white-space:pre-wrap;font-size:12px">${err.stack || err.message}</pre>
      <button onclick="localStorage.clear();location.reload()" style="margin-top:16px;padding:12px 24px;background:red;color:#fff;border:none;border-radius:8px;font-size:16px">重置数据并重试</button>
    </div>`;
  }
});

window.addEventListener('error', ev => {
  console.error('[GlobalError]', ev.message, ev.filename, ev.lineno);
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
  document.getElementById('export-json-btn').onclick = exportJSON;
  document.getElementById('import-json-btn').onclick = importJSON;
  document.getElementById('clear-btn').onclick = clearData;
  document.getElementById('notif-btn').onclick = requestNotif;

  // Meal tags
  document.querySelectorAll('.meal-btn').forEach(b => {
    b.onclick = () => {
      const active = b.classList.contains('active');
      document.querySelectorAll('.meal-btn').forEach(x=>x.classList.remove('active'));
      if (!active) b.classList.add('active');
    };
  });
  // Mood tags
  document.querySelectorAll('.mood-btn').forEach(b => {
    b.onclick = () => {
      const active = b.classList.contains('active');
      document.querySelectorAll('.mood-btn').forEach(x=>x.classList.remove('active'));
      if (!active) b.classList.add('active');
    };
  });
}

function handleOnboard() {
  const name = document.getElementById('ob-name').value.trim() || '朋友';
  const startJin = parseFloat(document.getElementById('ob-start').value);
  const targetJin = parseFloat(document.getElementById('ob-target').value);
  if (!startJin || !targetJin) { alert('请填写体重信息（单位：斤）'); return; }
  data.settings.name = name;
  data.settings.startWeight = fromJin(startJin);  // 斤 → kg 存储
  data.settings.targetWeight = fromJin(targetJin);
  saveData(data);
  showScreen('main');
  renderAll();
}

function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-'+page).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page===page));
  window.scrollTo({ top: 0, behavior: 'instant' }); // body-scroll: reset position on page switch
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
  document.getElementById('stat-current').textContent = last ? fmtJin(last) : '--';
  const change = last && s.startWeight ? (last - s.startWeight) : null;
  const changeEl = document.getElementById('stat-change');
  changeEl.textContent = change != null ? (change>=0?'+':'')+fmtJin(change) : '--';
  changeEl.className = 'stat-num' + (change==null?'': change<0?' positive':change>0?' negative':'');
  document.getElementById('stat-streak').textContent = streak;
  const toTarget = last && s.targetWeight ? (last - s.targetWeight) : null;
  document.getElementById('stat-target').textContent = toTarget != null ? fmtJin(Math.abs(toTarget)) : '--';

  // Plateau
  const plateau = inPlateau(data);
  const pc = document.getElementById('plateau-card');
  pc.classList.toggle('hidden', !plateau);
  if (plateau) document.getElementById('plateau-text').textContent = PLATEAU_MSGS[Math.floor(Math.random()*PLATEAU_MSGS.length)];

  // Weekly trend badge
  renderWeeklyTrend();
  renderMiniChart();
  renderBMICard();
  renderIRInsight();
  renderMealAdvisor();
  checkAchievements();
  renderTrendPrediction();
  renderSpikeAlert();
  renderDietInsight();
  renderDynamicAdvice();
  checkMilestone();
}

function renderSlot(session, rec) {
  const valEl   = document.getElementById(session+'-val');
  const badgeEl = document.getElementById(session+'-badge');
  const slotEl  = document.getElementById('slot-'+session);
  const delBtn  = document.getElementById('del-'+session);
  if (rec) {
    valEl.textContent = fmtJin(rec.weight)+' 斤';
    badgeEl.textContent = '已记录 ✓'; badgeEl.className = 'slot-badge done';
    slotEl.style.opacity = '1';
    delBtn.classList.remove('hidden');
    delBtn.onclick = () => deleteRecord(rec.date, rec.session);
  } else {
    const h = new Date().getHours();
    const isPast = session==='morning' ? h>=12 : h>=23;
    valEl.textContent = '未记录';
    if (isPast) { badgeEl.textContent='已错过'; badgeEl.className='slot-badge missed'; }
    else { badgeEl.textContent='待记录'; badgeEl.className='slot-badge pending'; }
    slotEl.style.opacity = isPast ? '0.6':'1';
    delBtn.classList.add('hidden');
  }
}

function deleteRecord(date, session) {
  if (!confirm(`确认删除这条${session==='morning'?'早晨':'晚间'}记录？`)) return;
  data.records = data.records.filter(r => !(r.date===date && r.session===session));
  saveData(data); renderAll();
  showToastMsg('记录已删除', '🗑️');
}

function renderWeeklyTrend() {
  const badge = document.getElementById('weekly-trend');
  const recs = data.records.filter(r=>r.date>=getDateMinus(7));
  if (recs.length < 2) { badge.textContent=''; return; }
  const first = recs[0].weight, last2 = recs[recs.length-1].weight;
  const diff = last2 - first;
  if (diff < -0.05) { badge.textContent='↓ '+fmtJin(Math.abs(diff))+'斤'; badge.className='trend-badge down'; }
  else if (diff > 0.05) { badge.textContent='↑ '+fmtJin(diff)+'斤'; badge.className='trend-badge up'; }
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

function renderBMICard() {
  const bmi = getBMI(data);
  const card = document.getElementById('bmi-card');
  if (!bmi) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  const info = getBMIInfo(bmi);
  document.getElementById('bmi-num').textContent = bmi;
  const tagEl = document.getElementById('bmi-tag');
  tagEl.textContent = info.label; tagEl.style.color = info.color;
  const pct = Math.min(96, Math.max(4, (bmi - 14) / 20 * 100));
  document.getElementById('bmi-indicator').style.left = pct + '%';
  const notes = { '偏轻':'建议适当增加优质蛋白摄入', '健康':'保持当前体重区间', '超重':'适当减重有助改善胰岛素抵抗', '肥胖':'减重对胰岛素抵抗改善效果显著' };
  document.getElementById('bmi-note').textContent = notes[info.label] || '';
}

function renderIRInsight() {
  const deltas7 = getDailyDeltas(data, 7);
  const deltasToday = getDailyDeltas(data, 1);
  const todayDelta = deltasToday.length ? deltasToday[deltasToday.length-1] : null;
  const avgDelta = deltas7.length ? deltas7.reduce((s,d)=>s+d,0)/deltas7.length : null;
  document.getElementById('ir-today').textContent = todayDelta!=null ? fmtJin(todayDelta)+'斤' : '--';
  document.getElementById('ir-avg').textContent   = avgDelta!=null   ? fmtJin(avgDelta)+'斤'   : '--';
  const trendEl = document.getElementById('ir-trend');
  if (deltas7.length >= 4) {
    const recent = deltas7.slice(-2).reduce((s,d)=>s+d,0)/2;
    const prev   = deltas7.slice(0,-2).reduce((s,d)=>s+d,0)/Math.max(1,deltas7.length-2);
    if (recent < prev-0.05) { trendEl.textContent='↓ 改善'; trendEl.style.color='var(--green)'; }
    else if (recent > prev+0.05) { trendEl.textContent='↑ 上升'; trendEl.style.color='var(--red)'; }
    else { trendEl.textContent='→ 持平'; trendEl.style.color='var(--text3)'; }
  } else { trendEl.textContent='--'; trendEl.style.color=''; }
  const refDelta = avgDelta ?? todayDelta;
  const level = refDelta!=null ? getIRLevel(refDelta) : 'no_data';
  const signalMap = { excellent:'🟢', normal:'🟡', high:'🟠', very_high:'🔴', no_data:'⚪' };
  document.getElementById('ir-signal').textContent = signalMap[level];
  const pool = IR_ADVICE[level] || IR_ADVICE['no_data'];
  document.getElementById('ir-advice').textContent = pool[Math.floor(Math.random()*pool.length)];
}

// ── RECORD MODAL ─────────────────────────────────────────────────────────────
function openModal() {
  const h = new Date().getHours();
  currentSession = h >= 12 ? 'evening' : 'morning';
  document.querySelectorAll('.sess-tab').forEach(t=>{ t.classList.toggle('active', t.dataset.session===currentSession); });
  // Set date to today (allow editing to past dates)
  const dateEl = document.getElementById('rec-date');
  dateEl.value = today();
  dateEl.max   = today();  // prevent future dates
  const last = lastWeight(data);
  if (last) document.getElementById('w-input').value = fmtJin(last);
  document.querySelectorAll('.meal-btn,.mood-btn').forEach(b=>b.classList.remove('active'));
  const existing = data.records.find(r=>r.date===today()&&r.session===currentSession);
  if (existing) {
    if (existing.meal) document.querySelector(`.meal-btn[data-meal="${existing.meal}"]`)?.classList.add('active');
    if (existing.mood) document.querySelector(`.mood-btn[data-mood="${existing.mood}"]`)?.classList.add('active');
  }
  document.getElementById('overlay').classList.remove('hidden');
  updateLastRec();
  setTimeout(()=>document.getElementById('w-input').focus(), 100);
  // Update hint when date changes
  dateEl.onchange = () => updateLastRec();
}
function closeModal() { document.getElementById('overlay').classList.add('hidden'); }
function adjustWeight(delta) {
  const el = document.getElementById('w-input');
  const val = parseFloat(el.value)||0;
  el.value = Math.max(60, Math.min(600, val+delta)).toFixed(1); // 斤范围: 60~600
}
function updateLastRec() {
  const selDate = document.getElementById('rec-date')?.value || today();
  const isToday = selDate === today();
  const prev = data.records.find(r=>r.date===selDate && r.session===currentSession);
  const el = document.getElementById('last-rec');
  const label = currentSession==='morning'?'早晨':'晚间';
  const dateLabel = isToday ? '今天' : selDate;
  if (prev) el.textContent = `${dateLabel}${label}已记录 ${fmtJin(prev.weight)} 斤，提交将覆盖`;
  else {
    const last = lastWeight(data);
    el.textContent = last ? `上次记录：${fmtJin(last)} 斤` : '首次记录，加油！';
  }
}

function submitWeight() {
  const wJin = parseFloat(document.getElementById('w-input').value);
  if (!wJin || wJin<60 || wJin>600) { alert('请输入有效体重 (60-600 斤)'); return; }
  const w = fromJin(wJin);
  const t = document.getElementById('rec-date')?.value || today();  // ← use selected date
  const prevLast = lastWeight(data);
  const wasInPlateau = inPlateau(data);
  const meal = document.querySelector('.meal-btn.active')?.dataset.meal || '';
  const mood = document.querySelector('.mood-btn.active')?.dataset.mood || '';
  data.records = data.records.filter(r=>!(r.date===t && r.session===currentSession));
  data.records.push({ date:t, session:currentSession, weight:w, timestamp:Date.now(), meal, mood });
  data.records.sort((a,b)=>a.timestamp-b.timestamp);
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
    if (diff <= -0.1) { emoji='💪'; msg=`下降了 ${fmtJin(Math.abs(diff))} 斤！身体在悄悄改变`; }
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
  const valsJin = vals.map(v => v * 2); // 转换为斤显示
  const targetJin = target ? target * 2 : null;
  const datasets = [{ label:'体重', data:valsJin, borderColor:'#6366f1', backgroundColor:'rgba(99,102,241,0.1)', borderWidth:2.5, pointRadius:4, pointBackgroundColor:'#6366f1', tension:0.4, fill:true }];
  if (targetJin) datasets.push({ label:'目标', data:labels.map(()=>targetJin), borderColor:'rgba(52,211,153,0.5)', borderWidth:1.5, borderDash:[6,4], pointRadius:0, fill:false });

  mainChart = new Chart(ctx, {
    type:'line', data:{ labels:labels.map(l=>l.slice(5)), datasets },
    options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label:ctx=>`${parseFloat(ctx.raw).toFixed(1)} 斤` } } }, scales:{ x:{ grid:{color:'rgba(255,255,255,0.05)'}, ticks:{color:'#475569',maxTicksLimit:7} }, y:{ grid:{color:'rgba(255,255,255,0.05)'}, ticks:{color:'#475569', callback:v=>v+' 斤'} } }, animation:{duration:600} }
  });

  const max=Math.max(...vals), min=Math.min(...vals), avg=vals.reduce((a,b)=>a+b,0)/vals.length;
  document.getElementById('cs-max').textContent = fmtJin(max)+' 斤';
  document.getElementById('cs-min').textContent = fmtJin(min)+' 斤';
  document.getElementById('cs-avg').textContent = fmtJin(avg)+' 斤';
  const chg = vals[vals.length-1]-vals[0];
  const chgEl = document.getElementById('cs-change');
  chgEl.textContent = (chg>=0?'+':'')+fmtJin(chg)+' 斤';
  chgEl.style.color = chg<0?'var(--green)':chg>0?'var(--red)':'var(--text2)';
}
function clearChartStats() {
  ['cs-max','cs-min','cs-avg','cs-change'].forEach(id=>{ document.getElementById(id).textContent='--'; document.getElementById(id).style.color=''; });
}

// ── CALENDAR ─────────────────────────────────────────────────────────────────
function renderCalendar() {
  const wrap = document.getElementById('cal-wrap');
  const weightMap = {}, recDates = {};
  data.records.forEach(r => {
    recDates[r.date] = (recDates[r.date]||0)+1;
    if (r.session==='morning') weightMap[r.date] = r.weight;
  });
  const t = today();
  const end = new Date(t);
  const start = new Date(t); start.setDate(start.getDate()-89);
  while (start.getDay()!==0) start.setDate(start.getDate()-1);

  const target = data.settings.targetWeight;
  // Determine if each day is trending down vs previous morning
  const morningDates = Object.keys(weightMap).sort();

  let cols = [], col = [];
  let cur = new Date(start);
  while (cur <= end) {
    const ds = cur.toISOString().slice(0,10);
    const cnt = Math.min(recDates[ds]||0, 2);
    const w = weightMap[ds];
    const cell = document.createElement('div');

    let colorClass;
    if (!cnt) {
      colorClass = 'dcal-empty';
    } else if (w && target) {
      colorClass = w <= target ? 'dcal-good' : 'dcal-normal';
    } else if (w) {
      // Color by trend: compare to previous morning
      const idx = morningDates.indexOf(ds);
      const prevW = idx > 0 ? weightMap[morningDates[idx-1]] : null;
      colorClass = (prevW && w < prevW) ? 'dcal-good' : 'dcal-normal';
    } else {
      colorClass = 'dcal-normal'; // evening only
    }

    cell.className = `cal-cell ${colorClass}${ds===t?' today':''}`;
    cell.title = ds + (w ? ` ${(w*2).toFixed(1)} 斤` : (cnt ? ' (打卡)' : ''));
    col.push(cell);
    if (cur.getDay()===6 || cur.toDateString()===end.toDateString()) {
      const c = document.createElement('div'); c.className='cal-col';
      col.forEach(el => c.appendChild(el)); cols.push(c); col=[];
    }
    cur.setDate(cur.getDate()+1);
  }
  const grid = document.createElement('div'); grid.className='cal-grid';
  cols.forEach(c => grid.appendChild(c));
  wrap.innerHTML=''; wrap.appendChild(grid);
  document.getElementById('cal-streak').textContent = getStreak(data);

  // ── Recent weight list ─────────────────────────────────────────────────────
  const listEl = document.getElementById('cal-recent-list');
  if (!listEl) return;
  const recent = morningDates.slice(-7).reverse();
  if (!recent.length) { listEl.innerHTML = '<div class="cal-no-data">还没有早晨体重记录</div>'; return; }
  listEl.innerHTML = recent.map((ds, i) => {
    const w = weightMap[ds];
    const wJin = (w*2).toFixed(1);
    const prev = recent[i+1] ? weightMap[recent[i+1]] : null;
    const delta = prev ? ((w - prev)*2) : null;
    const deltaStr = delta !== null
      ? `<span class="crw-delta ${delta<0?'crw-down':delta>0?'crw-up':'crw-flat'}">${delta<0?'↓':'↑'} ${Math.abs(delta).toFixed(1)}</span>`
      : '';
    const dateLabel = ds.slice(5).replace('-', '/');
    return `<div class="crw-row">
      <span class="crw-date">${dateLabel}</span>
      <span class="crw-val">${wJin} 斤</span>
      ${deltaStr}
    </div>`;
  }).join('');
}

// ── ACHIEVEMENTS ─────────────────────────────────────────────────────────────
function checkAchievements() {
  ACHIEVEMENTS.forEach(a=>{ if(!data.achievements.unlocked.includes(a.id) && a.check(data)) { data.achievements.unlocked.push(a.id); saveData(data); } });
}
function renderAchievements() {
  checkAchievements();
  const grid = document.getElementById('ach-grid');
  const unlocked = data.achievements.unlocked;
  const total = ACHIEVEMENTS.length;
  const got = unlocked.length;

  const rarityMap = {
    common:    { label: '普通', color: '#8e8e93' },
    uncommon:  { label: '优秀', color: '#34c759' },
    rare:      { label: '稀有', color: '#007aff' },
    epic:      { label: '史诗', color: '#5856d6' },
    legendary: { label: '传奇', color: '#ff9500' },
  };

  grid.innerHTML = `<div class="ach-summary">
    <div class="ach-summary-text">已解锁 <strong>${got}</strong> / ${total} 个成就</div>
    <div class="ach-progress-wrap">
      <div class="ach-progress-bar" style="width:${Math.round(got/total*100)}%"></div>
    </div>
  </div>`;

  ACHIEVEMENTS.forEach(a => {
    const isUnlocked = unlocked.includes(a.id);
    const rarity = rarityMap[a.rarity] || rarityMap.common;
    const card = document.createElement('div');
    card.className = `ach-card ${isUnlocked ? 'unlocked' : 'locked'} rarity-${a.rarity || 'common'}`;
    card.style.setProperty('--rc', rarity.color);
    card.innerHTML = `
      <div class="ach-rarity-badge" style="background:${rarity.color}22;color:${rarity.color}">${rarity.label}</div>
      <div class="ach-emoji">${isUnlocked ? a.emoji : '❓'}</div>
      <div class="ach-name">${isUnlocked ? a.name : '???'}</div>
      <div class="ach-desc">${a.desc}</div>
      ${isUnlocked ? `<div class="ach-story">"${a.story || ''}"</div><div class="ach-unlocked-badge">✓ 已解锁</div>` : ''}
    `;
    grid.appendChild(card);
  });
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────
function loadSettings() {
  const s = data.settings;
  document.getElementById('set-name').value = s.name||'';
  document.getElementById('set-start').value = s.startWeight ? (s.startWeight*2).toFixed(1) : '';
  document.getElementById('set-target').value = s.targetWeight ? (s.targetWeight*2).toFixed(1) : '';
  document.getElementById('set-height').value = s.height||'';
  document.getElementById('set-morning').value = s.morningTime||'07:00';
  document.getElementById('set-evening').value = s.eveningTime||'21:00';
  document.getElementById('set-gemini-key').value = s.geminiKey||'';
  document.getElementById('set-notif').checked = s.notificationsEnabled||false;
  // Load dietary preferences
  const prefs = s.dietaryPrefs || [];
  document.querySelectorAll('#pref-chips input[type=checkbox]').forEach(c => {
    c.checked = prefs.includes(c.value);
  });
}
function saveSettings() {
  data.settings.name = document.getElementById('set-name').value.trim()||'朋友';
  const startJin = parseFloat(document.getElementById('set-start').value)||0;
  const targetJin = parseFloat(document.getElementById('set-target').value)||0;
  data.settings.startWeight = startJin ? fromJin(startJin) : 0;
  data.settings.targetWeight = targetJin ? fromJin(targetJin) : 0;
  data.settings.height = parseFloat(document.getElementById('set-height').value)||0;
  data.settings.morningTime = document.getElementById('set-morning').value||'07:00';
  data.settings.eveningTime = document.getElementById('set-evening').value||'21:00';
  data.settings.geminiKey = document.getElementById('set-gemini-key').value.trim();
  data.settings.notificationsEnabled = document.getElementById('set-notif').checked;
  // Save dietary preferences
  const chips = document.querySelectorAll('#pref-chips input[type=checkbox]');
  data.settings.dietaryPrefs = [...chips].filter(c=>c.checked).map(c=>c.value);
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
  const mealLabel = { fasting:'轻断食', low:'低碳', normal:'正常', high:'高碳', cheat:'大餐' };
  const moodLabel = { good:'😊', neutral:'😐', bad:'😔' };
  const rows = [['日期','时段','体重(斤)','体重(kg)','饮食','心情'], ...data.records.map(r=>[r.date, r.session==='morning'?'早晨':'晚间', (r.weight*2).toFixed(1), r.weight, mealLabel[r.meal]||'', moodLabel[r.mood]||''])];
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

// ── DYNAMIC ADVICE ────────────────────────────────────────────────────────────
function renderDynamicAdvice() {
  const card  = document.getElementById('dynadvice-card');
  const mornings = data.records.filter(r => r.session === 'morning').slice(-14);
  if (mornings.length < 3) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');

  const last  = mornings[mornings.length - 1].weight;
  const first = mornings[0].weight;
  const diff  = last - first; // kg, negative = lost
  const diffJin = (diff * 2).toFixed(1);
  const days  = mornings.length;

  // Calc daily slope
  const slope = diff / days; // kg/day
  const target = data.settings.targetWeight;
  const toTarget = target ? (last - target) * 2 : null; // jin remaining

  let icon, title, body;

  if (slope < -0.05) {
    // Losing steadily
    icon = '🔥'; title = '势头很好，继续';
    if (toTarget && toTarget > 0) {
      body = `近 ${days} 天减了 ${Math.abs(diffJin)} 斤，按这个速度还差 ${toTarget.toFixed(1)} 斤到目标。保持现在的饮食节奏就行，不要着急加码。`;
    } else if (toTarget && toTarget <= 0) {
      body = `你已经达到目标体重了！现在的任务是维持，不需要再刻意减了。`;
    } else {
      body = `近 ${days} 天减了 ${Math.abs(diffJin)} 斤，趋势很好。继续保持现在的饮食方式，不需要做额外改变。`;
    }
  } else if (slope > 0.05) {
    // Gaining
    icon = '⚠️'; title = '近期有上涨趋势';
    body = `近 ${days} 天体重整体上涨了 ${diffJin} 斤。回想一下最近几天的饮食——精制碳水、外卖、高盐食物是最常见的原因。今晚可以吃清淡一点。`;
  } else {
    // Plateau or stable
    if (inPlateau(data)) {
      icon = '📊'; title = '遇到平台期了';
      body = `近期体重基本稳定，可能进入平台期。可以尝试：① 减少一顿主食 ② 增加散步时间 ③ 调整进食时间窗口。坚持打卡，数据会告诉你接下来的变化。`;
    } else {
      icon = '📈'; title = '体重基本稳定';
      body = `近 ${days} 天体重变化不大（${diffJin >= 0 ? '+' : ''}${diffJin} 斤）。如果想继续减，重点放在控制精制碳水和进食时间上。`;
    }
  }

  document.getElementById('dynadvice-icon').textContent  = icon;
  document.getElementById('dynadvice-title').textContent = title;
  document.getElementById('dynadvice-body').textContent  = body;
}

// ── TREND PREDICTION ──────────────────────────────────────────────────────────
function calcTrend() {
  const mornings = data.records.filter(r => r.session === 'morning').slice(-14);
  if (mornings.length < 4) return null;
  const target = data.settings.targetWeight;
  if (!target) return null;
  const last = mornings[mornings.length - 1].weight;
  if (last <= target) return { reached: true };

  // Linear regression: kg/day slope
  const t0 = new Date(mornings[0].date).getTime();
  const pts = mornings.map(r => ({ x: (new Date(r.date) - t0) / 86400000, y: r.weight }));
  const n = pts.length;
  const sx = pts.reduce((s,p)=>s+p.x,0), sy = pts.reduce((s,p)=>s+p.y,0);
  const sxy = pts.reduce((s,p)=>s+p.x*p.y,0), sx2 = pts.reduce((s,p)=>s+p.x*p.x,0);
  const slope = (n*sxy - sx*sy) / (n*sx2 - sx*sx);
  if (slope >= -0.001) return { stagnant: true };

  const daysNeeded = Math.ceil((last - target) / Math.abs(slope));
  const eta = new Date(); eta.setDate(eta.getDate() + daysNeeded);
  const etaStr = eta.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
  return { daysNeeded, slopeJin: (slope * 2).toFixed(2), etaStr };
}

function renderTrendPrediction() {
  const card = document.getElementById('trend-card');
  const t = calcTrend();
  if (!t) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');

  if (t.reached) {
    document.getElementById('trend-days').textContent = '🎯';
    document.getElementById('trend-label').textContent = '已达到目标体重！';
    document.getElementById('trend-sub').textContent = '太棒了，继续保持 💪';
    document.getElementById('trend-badge').textContent = '';
    return;
  }
  if (t.stagnant) {
    card.classList.add('hidden'); return;
  }
  document.getElementById('trend-days').textContent = t.daysNeeded;
  document.getElementById('trend-label').textContent = '天后达到目标体重';
  document.getElementById('trend-sub').textContent = `预计 ${t.etaStr} · 当前速度 ${Math.abs(t.slopeJin)} 斤/天`;
  document.getElementById('trend-badge').textContent = '按当前趋势';
}

// ── SPIKE ALERT ───────────────────────────────────────────────────────────────
function checkWeightSpike() {
  const mornings = data.records.filter(r => r.session === 'morning');
  if (mornings.length < 2) return null;
  const today = mornings[mornings.length - 1];
  const prev  = mornings[mornings.length - 2];
  const d1 = new Date(prev.date), d2 = new Date(today.date);
  if (Math.round((d2 - d1) / 86400000) !== 1) return null;
  const spike = today.weight - prev.weight;
  if (spike < 0.25) return null; // 0.5斤以下不提醒
  return { spikeJin: (spike * 2).toFixed(1), date: today.date };
}

function renderSpikeAlert() {
  const card = document.getElementById('spike-card');
  const dismissed = sessionStorage.getItem('spike_dismissed');
  const spike = checkWeightSpike();
  if (!spike || dismissed === spike.date) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  document.getElementById('spike-body').textContent =
    `比昨天重了 ${spike.spikeJin} 斤。大概率不是真的胖了，下面这些都能让数字蹿一蹿：`;
  document.getElementById('spike-close').onclick = () => {
    sessionStorage.setItem('spike_dismissed', spike.date);
    card.classList.add('hidden');
  };
}

// ── DIET INSIGHT ──────────────────────────────────────────────────────────────
function calcDietInsight() {
  const recs = data.records;
  if (recs.length < 20) return null;
  const dayMap = {};
  recs.forEach(r => {
    if (!dayMap[r.date]) dayMap[r.date] = {};
    if (r.session === 'morning') dayMap[r.date].w = r.weight;
    if (r.meal) dayMap[r.date].meal = r.meal;
  });
  const days = Object.keys(dayMap).sort();
  const deltas = { low:[], normal:[], high:[], cheat:[] };
  for (let i = 0; i < days.length - 1; i++) {
    const cur = dayMap[days[i]], nxt = dayMap[days[i+1]];
    const gap = Math.round((new Date(days[i+1]) - new Date(days[i])) / 86400000);
    if (gap !== 1 || !cur.meal || cur.w == null || nxt.w == null) continue;
    if (deltas[cur.meal]) deltas[cur.meal].push(nxt.w - cur.w);
  }
  const names = { low:'🥗 低碳餐', normal:'🍚 正常餐', high:'🍔 高碳餐', cheat:'🍰 大餐' };
  const results = [];
  Object.entries(deltas).forEach(([k, arr]) => {
    if (arr.length < 3) return;
    const avg = arr.reduce((s,v)=>s+v,0) / arr.length;
    results.push({ key:k, name:names[k], avgJin:(avg*2).toFixed(2), count:arr.length, positive: avg > 0 });
  });
  return results.length >= 2 ? results.sort((a,b)=>parseFloat(a.avgJin)-parseFloat(b.avgJin)) : null;
}

function renderDietInsight() {
  const card = document.getElementById('insight-card');
  const insights = calcDietInsight();
  if (!insights) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  document.getElementById('insight-body').innerHTML = insights.map(ins => {
    const sign = parseFloat(ins.avgJin) >= 0 ? '+' : '';
    const cls = parseFloat(ins.avgJin) < 0 ? 'insight-good' : 'insight-bad';
    return `<div class="insight-row">
      <span class="insight-name">${ins.name}</span>
      <span class="insight-delta ${cls}">${sign}${ins.avgJin} 斤</span>
      <span class="insight-cnt">次日均值（${ins.count}次）</span>
    </div>`;
  }).join('');
}

// ── MILESTONE CELEBRATION ─────────────────────────────────────────────────────
function checkMilestone() {
  const start = data.settings.startWeight;
  const last  = lastWeight(data);
  if (!start || !last || last >= start) return;
  const lostJin = (start - last) * 2;
  const milestone = Math.floor(lostJin);
  if (milestone < 1) return;
  const lastCelebrated = data.settings.lastMilestoneCelebrated || 0;
  if (milestone <= lastCelebrated) return;
  data.settings.lastMilestoneCelebrated = milestone;
  saveData();
  showMilestoneCelebration(milestone);
}

function showMilestoneCelebration(jin) {
  const emojis   = ['🥇','🏆','🎖️','🌟','💎','🔥','⚡','🚀'];
  const messages = [
    '减了第一斤！万里长征第一步，今天开始不一样了 ✨',
    '两斤了！别人还没开始，你已经在路上了 💪',
    '三斤！坚持了这么久，你的身体在悄悄改变 🌱',
    '四斤！衣服是不是开始松了？你值得更好的自己 👏',
    '五斤！这是一个真正的里程碑，恭喜你 🎊',
    '六斤了！半年前的你可能觉得这很难，但你做到了！',
    '七斤！你已经超越了大多数只想不做的人 🌟',
    '八斤！继续，前方是一个更健康、更自信的你 🚀',
  ];
  const msg   = messages[Math.min(jin - 1, messages.length - 1)] || `累计减重 ${jin} 斤，你的坚持令人佩服！🎉`;
  const emoji = emojis[Math.min(jin - 1, emojis.length - 1)];
  document.getElementById('milestone-emoji').textContent = emoji;
  document.getElementById('milestone-title').textContent = `减重 ${jin} 斤达成！`;
  document.getElementById('milestone-msg').textContent   = msg;
  const overlay = document.getElementById('milestone-overlay');
  overlay.classList.remove('hidden');
  if (window.confetti) {
    confetti({ particleCount: 160, spread: 100, origin: { y: 0.5 } });
    setTimeout(() => confetti({ particleCount: 80, spread: 70, angle: 60, origin: { x: 0 } }), 600);
    setTimeout(() => confetti({ particleCount: 80, spread: 70, angle: 120, origin: { x: 1 } }), 800);
  }
  document.getElementById('milestone-btn').onclick = () => overlay.classList.add('hidden');
}

// ── DATA BACKUP / RESTORE ─────────────────────────────────────────────────────
function exportJSON() {
  data.settings._backupTime = new Date().toISOString();
  saveData();
  const str = JSON.stringify(data, null, 2);
  const blob = new Blob([str], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const filename = `holdon-backup-${today()}.json`;

  // iOS: use share sheet if available
  if (navigator.share && /iPhone|iPad/i.test(navigator.userAgent)) {
    const file = new File([blob], filename, { type: 'application/json' });
    navigator.share({ title: '体重数据备份', files: [file] })
      .catch(() => _downloadJSON(url, filename));
  } else {
    _downloadJSON(url, filename);
  }
}
function _downloadJSON(url, filename) {
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importJSON() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (!imported.records || !imported.settings) throw new Error('文件格式不正确');
        data = { ...defaultData(), ...imported };
        saveData(); renderAll();
        alert(`✅ 恢复成功！共 ${data.records.length} 条记录`);
      } catch (err) { alert(`❌ 恢复失败: ${err.message}`); }
    };
    reader.readAsText(file);
  };
  input.click();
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

// ── FOOD PHOTO ANALYSIS ───────────────────────────────────────────────────
const MEAL_TAG_MAP = { '低 GI': 'low', '中 GI': 'normal', '高 GI': 'high' };

async function analyzeFood(base64, mimeType) {
  const key = data.settings.geminiKey;
  if (!key) throw new Error('请先在设置中填入 DeepSeek API Key');

  const prompt = `你是一位专注胰岛素抵抗饮食管理的营养师。分析这张食物照片，以 JSON 格式返回：
{
  "foods": ["食物1", "食物2"],
  "gi_level": "低GI|中GI|高GI",
  "ir_impact": "胰岛素友好|还可以|需注意|警示",
  "meal_tag": "fasting|low|normal|high|cheat",
  "summary": "一句话总结（15字内）",
  "advice": "针对胰岛素抵抗的具体建议（55字内）",
  "gi_score": 1到10的数字
}
只返回 JSON，不要其他文字。`;

  const resp = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`
    },
    body: JSON.stringify({
      model: 'deepseek-v4-flash',
      messages: [{
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
          { type: 'text', text: prompt }
        ]
      }],
      max_tokens: 500,
      temperature: 0.3
    })
  });

  if (!resp.ok) {
    const err = await resp.json().catch(()=>({}));
    const msg = err?.error?.message || `HTTP ${resp.status}`;
    if (resp.status === 400) throw new Error(`请求错误: ${msg}`);
    if (resp.status === 402) throw new Error('DeepSeek 余额不足，请充值');
    if (resp.status === 403 || resp.status === 401) throw new Error('DeepSeek API Key 无效，请在设置中重新填写');
    throw new Error(`分析失败: ${msg}`);
  }

  const json = await resp.json();
  const text = json.choices?.[0]?.message?.content || '';
  const clean = text.replace(/```json\n?/g,'').replace(/```/g,'').trim();
  return JSON.parse(clean);
}



function renderFoodResult(result) {
  const body = document.getElementById('food-result-body');
  const giClass = { '低GI':'far-gi-low', '中GI':'far-gi-medium', '高GI':'far-gi-high' }[result.gi_level] || 'far-gi-medium';
  const mealNames = { fasting:'⏸ 轻断', low:'🥗 低碳', normal:'🍚 正常', high:'🍔 高碳', cheat:'🍰 大餐' };
  body.innerHTML = `
    <div class="food-analysis-result">
      <div class="far-foods">🍽️ ${(result.foods||[]).join('  ・  ')}</div>
      <div class="far-gi-row">
        <span class="far-gi-badge ${giClass}">${result.gi_level} · GI${result.gi_score||'?'}/10</span>
        <span class="far-ir-badge">${result.ir_impact}</span>
      </div>
      <div class="far-advice">${result.advice}</div>
      <div class="far-auto-tag">✅ 已自动标记为 <b>${mealNames[result.meal_tag]||'正常'}</b></div>
    </div>`;
  // Auto-select meal tag
  document.querySelectorAll('.meal-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.meal === result.meal_tag);
  });
}

const _foodInput = document.getElementById('food-photo-input');
if (_foodInput) {
  _foodInput.addEventListener('change', async function(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const resultEl = document.getElementById('food-result');
    const bodyEl   = document.getElementById('food-result-body');
    const previewEl = document.getElementById('food-preview');
    const objectUrl = URL.createObjectURL(file);
    previewEl.src = objectUrl;
    resultEl.classList.remove('hidden');
    bodyEl.innerHTML = `<div class="food-analyzing"><div class="food-spinner"></div><span>正在分析食物...</span></div>`;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      const base64 = dataUrl.split(',')[1];
      const mimeType = file.type || 'image/jpeg';
      try {
        const result = await analyzeFood(base64, mimeType);
        renderFoodResult(result);
      } catch (err) {
        bodyEl.innerHTML = `<div class="far-error">⚠️ 分析失败: ${err.message}</div>`;
      }
    };
    reader.readAsDataURL(file);
    this.value = '';
  });
}

const _clearBtn = document.getElementById('food-result-clear');
if (_clearBtn) {
  _clearBtn.addEventListener('click', () => {
    document.getElementById('food-result').classList.add('hidden');
    document.getElementById('food-preview').src = '';
  });
}
