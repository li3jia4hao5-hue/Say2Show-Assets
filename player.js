'use strict';

const $ = selector => document.querySelector(selector);
const query = new URLSearchParams(location.search);
let en = query.get('lang') === 'en';
const tr = (zh, english) => en ? english : zh;
const stamp = time => [Math.floor(time / 60), Math.floor(time % 60)]
  .map(n => String(n).padStart(2, '0')).join(':');

const clips = {
  'compare.mp4': {
    title: ['同一段口播，两种剪法', 'One voice track, two edits'],
    version: ['并排对照', 'Side by side'], shape: 'split',
  },
  'codex.mp4': {
    title: ['A 版 · Codex', 'Cut A · Codex'],
    version: ['A 版', 'Cut A'],
  },
  'codex-neon.mp4': {
    title: ['B 版 · Codex + Neon', 'Cut B · Codex + Neon'],
    version: ['B 版', 'Cut B'],
  },
  'directions.mp4': {
    title: ['AI 赚钱的三大类', 'Three ways to earn with AI'],
  },
  'subscriptions.mp4': {
    title: ['同一个主播，三种出镜方式', 'One presenter, three layouts'],
    moments: [[0, '主播全屏', 'Full screen'], [4, '人物左移', 'Title reveal'], [8, '小窗讲解', 'Picture in picture']],
  },
  'numbers.mp4': {
    title: ['AI 会员订阅，价格怎么算？', 'What does an AI subscription cost?'],
    moments: [[0, '原价', 'List price'], [2, '五折', 'Half price'], [4, '折合人民币', 'In yuan']],
  },
  'webb.mp4': {
    title: ['韦布望远镜的镜面如何展开？', 'How Webb’s mirrors unfold'],
    shape: 'portrait',
  },
};

const {owner, repository, assets, tag, files} = sampleConfig;
const configured = /^[a-z\d][a-z\d-]*$/i.test(owner);
const allowed = [...new Set(files)].filter(file => Object.hasOwn(clips, file));
const variants = allowed.filter(file => clips[file].version);
const base = `https://github.com/${owner}`;
const release = `${base}/${assets}/releases/download/${tag}/`;
const video = $('video');
const requested = query.get('video') ?? allowed[0];
let active = configured && allowed.includes(requested) ? requested : null;
let start = Number(query.get('t'));
if (!Number.isFinite(start) || start < 0) start = 0;

function updateLink(time) {
  const params = new URLSearchParams();
  if (active) {
    params.set('video', active);
    params.set('t', String(Math.floor(time)));
  }
  params.set('lang', en ? 'en' : 'zh');
  history.replaceState(null, '', '?' + params);
}

function button(parent, text, action, selected) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = text;
  if (selected !== undefined) el.setAttribute('aria-pressed', String(selected));
  el.addEventListener('click', action);
  parent.append(el);
  return el;
}

function render() {
  document.documentElement.lang = en ? 'en' : 'zh-CN';
  $('#brand-text').textContent = tr('声影', 'Demos');
  $('#lang').textContent = tr('English', '中文');
  $('#lang').lang = tr('en', 'zh-CN');
  $('#repo').hidden = !configured;
  if (configured) $('#repo').href = `${base}/${repository}`;
  $('#repo span').textContent = tr('返回主仓库', 'GitHub repo');
  $('#library').textContent = tr('演示节选', 'Demo excerpts');
  $('#count').textContent = String(allowed.length).padStart(2, '0');
  $('nav').hidden = !configured || !allowed.length;
  $('#list').replaceChildren();

  for (const [group, label] of [
    [variants, tr('剪辑对照', 'Compare edits')],
    [allowed.filter(f => !clips[f].version && !clips[f].shape), tr('横屏', 'Landscape')],
    [allowed.filter(f => clips[f].shape === 'portrait'), tr('竖屏', 'Portrait')],
  ]) {
    if (!group.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = label;
    $('#list').append(heading);
    for (const file of group) {
      const item = button($('#list'), tr(...clips[file].title), () => select(file));
      item.dataset.shape = clips[file].shape || 'wide';
      if (file === active) item.setAttribute('aria-current', 'true');
    }
  }

  $('#current').hidden = !active;
  $('#empty').hidden = Boolean(active);
  if (!active) {
    $('#empty').textContent = configured && allowed.length
      ? tr('此节选暂不可用，请从列表选择其他节选。', 'This excerpt is unavailable. Choose another from the list.')
      : tr('演示节选暂未发布。', 'No demo excerpts are available yet.');
    return;
  }

  const clip = clips[active];
  $('#current').dataset.shape = clip.shape || 'wide';
  $('#title').textContent = tr(...clip.title);
  document.title = $('#title').textContent + ' · Say2Show';
  $('#play').setAttribute('aria-label', tr('播放', 'Play'));
  $('#download').href = release + active;
  $('#download span').textContent = tr('下载 MP4', 'Download MP4');
  $('#format').textContent = tr('历史演示节选 · 中文原声 · 含 AI 合成画面或语音', 'Demo excerpt · Mandarin · AI-assisted video or voice');
  $('#error').textContent = tr('暂时无法在线播放。可下载 MP4 后观看。', 'Playback failed. Try downloading the MP4.');
  $('#versions').setAttribute('aria-label', tr('切换版本', 'Switch edits'));
  $('#versions').replaceChildren();
  if (clip.version && variants.length > 1) {
    for (const file of variants) {
      button($('#versions'), tr(...clips[file].version), () => select(file), file === active);
    }
  }
  $('#moments').setAttribute('aria-label', tr('跳转镜头', 'Jump to scene'));
  $('#moments').replaceChildren();
  const moments = clip.moments || (clip.version
    ? [[0, '从头看', 'Start over'], [9, '翻页对照', 'Calendar scene']]
    : [[0, '从头看', 'Start over']]);
  for (const [time, zh, english] of moments) {
    button($('#moments'), stamp(time) + '  ' + tr(zh, english), () => {
      start = time;
      updateLink(start);
      if (video.readyState >= 1) seek();
      play();
    });
  }
}

function seek() {
  video.currentTime = start >= video.duration ? 0 : start;
}

function play() {
  video.play().catch(() => {
    // Browsers may require a user gesture before playing with sound.
    $('#play').hidden = Boolean(video.error) || !video.paused;
  });
}

function load() {
  $('#error').hidden = true;
  $('#play').hidden = false;
  video.src = release + active;
}

function select(file) {
  if (!configured || !allowed.includes(file)) return;
  const sameCut = variants.includes(active) && variants.includes(file) && file !== active;
  start = sameCut ? (video.readyState ? video.currentTime : start) : 0;
  const fromList = $('#list').contains(document.activeElement);
  active = file;
  updateLink(start);
  render();
  if (fromList) {
    $('#list [aria-current]').focus({preventScroll: true});
    if ($('#current').getBoundingClientRect().top < 0) $('#current').scrollIntoView();
  } else {
    $('#versions [aria-pressed="true"]')?.focus({preventScroll: true});
  }
  load();
  play();
}

$('#lang').onclick = () => {
  en = !en;
  updateLink(video.readyState ? video.currentTime : start);
  render();
};
$('#play').onclick = play;
video.onloadedmetadata = seek;
video.onplay = () => { $('#play').hidden = true; };
video.onpause = () => { $('#play').hidden = Boolean(video.error); };
video.onerror = () => {
  $('#play').hidden = true;
  $('#error').hidden = false;
};

render();
if (active) {
  load();
  if (query.has('video')) play();
}
