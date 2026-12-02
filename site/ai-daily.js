const el = id => document.getElementById(id);
const calendar = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
});
function updateDate() {
  const now = new Date();
  const date = el('journal-date');
  date.dateTime = new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
  date.textContent = calendar.format(now);
}
updateDate();
setInterval(updateDate, 60000);
document.addEventListener('visibilitychange', updateDate);
const dialog = document.querySelector('dialog');
const tabs = ['全部','模型发布','政策观察','行业动态'];
const storageKey = 'jerrys.news.deleted.v1';
let hidden = new Set(JSON.parse(localStorage.getItem(storageKey) || '[]'));
let articles = [], category = '全部', limit = 12, selected, updated;
function button(text, action) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = action;
  return b;
}
function openArticle(item) {
  selected = item;
  el('meta').textContent = [item.category,item.source,item.date].join(' · ');
  el('headline').textContent = item.title;
  el('abstract').textContent = item.summary;
  el('original').href = item.url;
  dialog.showModal();
}
function render() {
  const visible = articles.filter(a => !hidden.has(a.url) && (category === '全部' || category === a.category));
  const nav = document.querySelector('nav');
  nav.replaceChildren(...tabs.map(t => {
    const b = button(t, () => { category = t; limit = 12; render(); });
    b.setAttribute('aria-pressed',String(category === t));
    return b;
  }));
  el('count').textContent = visible.length + ' 篇';
  el('list').replaceChildren(...visible.slice(0,limit).map(a => {
    const b = button('',() => openArticle(a));
    b.className = 'story';
    const line = document.createElement('small'), title = document.createElement('strong');
    line.textContent = [a.date,a.category,a.source].join('　/　');
    title.textContent = a.title;
    b.append(line,title);
    return b;
  }));
  if (!visible.length) el('list').textContent = '暂无可显示的记录';
  el('more').hidden = visible.length <= limit;
  const picks = category === '全部' ? tabs.slice(1).map(c => visible.find(a => a.category === c)).filter(Boolean) : visible.slice(0,3);
  const brief = el('brief');
  brief.scrollTop = 0;
  const queue = [...new Set([...picks, ...visible])];
  const makeEntry = a => {
    const b = button('',() => openArticle(a)), label = document.createElement('small');
    label.textContent = a.category + ' · ' + a.date;
    b.append(label,document.createElement('br'),a.summary);
    return b;
  };
  const group = document.createElement('div');
  group.append(...queue.map(makeEntry));
  const repeat = document.createElement('div');
  repeat.setAttribute('aria-hidden','true');
  repeat.append(...queue.map(a => {
    const entry = makeEntry(a);
    entry.tabIndex = -1;
    return entry;
  }));
  brief.replaceChildren(group, repeat);
  function fitLoop() { repeat.hidden = group.offsetHeight <= brief.clientHeight; }
  briefObserver.disconnect();
  briefObserver.observe(group);
  briefObserver.observe(brief);
  fitLoop();
}
el('more').onclick = () => {limit += 12; render()};
el('remove').onclick = () => {
  if (!confirm('从此浏览器的资讯记录中删除这篇文章？')) return;
  hidden.add(selected.url);
  localStorage.setItem(storageKey,JSON.stringify([...hidden]));
  dialog.close(); render();
};
async function load() {
  try {
    const response = await fetch('news.json',{cache:'no-store'});
    if (!response.ok) throw Error();
    const data = await response.json();
    articles = data.articles; updated = data.updated; render();
    el('status').textContent = '最近成功采集　' + new Date(updated).toLocaleString('zh-CN') + '　·　删除记录仅对本浏览器生效';
  } catch {el('status').textContent = '暂时无法读取资讯档案，请稍后刷新。'}
}
const briefObserver = new ResizeObserver(() => {
  const [group, repeat] = brief.children;
  if (repeat) repeat.hidden = group.offsetHeight <= brief.clientHeight;
});
load();
setInterval(load, 15*60*1000);

const brief = el('brief');
const panel = brief.closest('aside');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let previous = 0;
let fraction = 0;
function drift(now) {
  const elapsed = Math.min(now - previous, 64);
  previous = now;
  const [group, repeat] = brief.children;
  if (repeat && !repeat.hidden && !document.hidden && !dialog.open && !reducedMotion.matches &&
      !panel.matches(':hover, :focus-visible, :has(:focus-visible)')) {
    fraction += elapsed * .017;
    const pixels = Math.floor(fraction);
    if (pixels) {
      brief.scrollTop = (brief.scrollTop + pixels) % group.offsetHeight;
      fraction -= pixels;
    }
  }
  requestAnimationFrame(drift);
}
requestAnimationFrame(drift);
