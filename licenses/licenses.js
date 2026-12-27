'use strict';

const $ = selector => document.querySelector(selector);
const input = $('input');
const dialog = $('dialog');
let english = !navigator.language.toLowerCase().startsWith('zh');
let groups = [];
const text = (zh, en) => english ? en : zh;
const documents = new Map();

function labels(group) {
  const v = group.version;
  return {
    app: [text('应用与素材', 'App and assets'),
      text('DSH Go、DeepSeek Harness、Node.js、图标与字体', 'DSH Go, DeepSeek Harness, Node.js, icons and fonts'),
      'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
    flutter: ['Flutter · Dart',
      text('由 Flutter 汇总，包含跨平台依赖的声明', 'Notices collected by Flutter, including cross-platform dependencies'),
      'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5'],
    npm: [text('运行引擎 · npm', 'Runtime · npm'),
      'DSH ' + v + text(' 随附的软件包，部分仅有 package.json 声明', ' packages, some with only package.json metadata'),
      'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5'],
    linux: [text('Linux 内核与图形', 'Linux kernel and graphics'),
      'Kernarium, Mesa, ANGLE, libslirp, Noto Sans CJK',
      'M3 4h18v13H3zM12 17v4M8 21h8M7 8l2.5 2.5L7 13m5 0h4'],
    alpine: ['Alpine Linux ' + v,
      text('沙箱内安装的软件包、版本、许可标识和来源', 'Installed packages, versions, license identifiers and sources'),
      'M2 19 10 5l4 7 3-5 5 12zm5-9 3 2 3-2'],
    aot: ['Linux AOT',
      text('预编译组件的许可标识、源码和文件路径', 'License identifiers, source references and file paths'),
      'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3'],
    swift: [text('独立 Swift 版', 'Standalone Swift edition'),
      text('单独构建的 iOS 原生版所用的 Swift 软件包', 'Swift packages for the separately built native app'),
      'm7 6-5 6 5 6M17 6l5 6-5 6M14 4l-4 16'],
    upstream: [text('上游声明与素材授权', 'Upstream notices and artwork'),
      text('DSH Go 的原始说明，涵盖其他平台和品牌使用条款', 'DSH Go documentation covering other platforms and brand terms'),
      'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h6']
  }[group.id];
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value) node.textContent = value;
  return node;
}

function caption(title, subtitle) {
  const copy = element('span', 'copy');
  copy.append(element('strong', '', title));
  if (subtitle) copy.append(element('span', 'sub', subtitle));
  return copy;
}

async function json(name) {
  const response = await fetch('data/' + name);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

let active = 0;
dialog.onclose = () => { active++; };
async function show(group, [name, detail, refs]) {
  const request = ++active;
  $('#name').textContent = name;
  $('#detail').textContent = [labels(group)[0], detail].filter(Boolean).join(' · ');
  $('pre').textContent = text('正在加载…', 'Loading…');
  $('#reload').hidden = true;
  if (!dialog.open) dialog.showModal();
  $('#reader').scrollTop = 0;
  try {
    if (!documents.has(group.file)) documents.set(group.file, json(group.file));
    const data = await documents.get(group.file);
    if (active === request) $('pre').textContent = refs.map(i => data[i]).join('\n\n');
  } catch {
    documents.delete(group.file);
    if (active !== request) return;
    $('pre').textContent = text('暂时无法加载这份声明，请检查网络后重试。', 'Could not load this notice. Check your connection and try again.');
    $('#reload').hidden = false;
    $('#reload').onclick = () => show(group, [name, detail, refs]);
  }
}

function section(group, entries, expanded) {
  const [title, subtitle, path] = labels(group);
  const container = document.createElement('details');
  const summary = document.createElement('summary');
  const icon = element('span', 'icon');
  // Only the local, fixed SVG paths above are used as markup.
  icon.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>';
  summary.append(icon, caption(title, subtitle), element('span', 'count', entries.length));
  container.append(summary);
  const more = element('button', 'more', text('显示更多', 'Show more'));
  let offset = 0;
  function appendRows() {
    const rows = entries.slice(offset, offset + 40);
    for (const entry of rows) {
      const row = element('button', 'entry');
      row.append(caption(entry[0], entry[1]));
      row.onclick = () => show(group, entry);
      container.insertBefore(row, more);
    }
    offset += rows.length;
    more.hidden = offset >= entries.length;
  }
  more.hidden = true;
  more.onclick = appendRows;
  container.append(more);
  container.ontoggle = () => {
    if (container.open && !offset) appendRows();
  };
  if (expanded) appendRows();
  container.open = expanded;
  return container;
}

function render() {
  const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let matches = 0;
  const list = document.createDocumentFragment();
  for (const group of groups) {
    const title = labels(group)[0];
    const entries = group.entries.filter(([name, detail]) => {
      const value = [name, detail, group.id, title, group.version].join(' ').toLowerCase();
      return terms.every(t => value.includes(t));
    });
    if (!entries.length) continue;
    matches += entries.length;
    list.append(section(group, entries, terms.length > 0));
  }
  $('#status').textContent = !terms.length ? text('按类别浏览', 'Browse by category') :
    matches ? text('找到 ' + matches + ' 项', matches === 1 ? '1 result' : matches + ' results') :
    text('没有找到匹配项，请尝试其他名称或许可标识。', 'No results. Try another name or license identifier.');
  $('#groups').replaceChildren(list);
}

function localize() {
  document.documentElement.lang = text('zh-Hans', 'en');
  $('#home').href = text('../#zh', '../#en');
  $('#language').lang = text('en', 'zh-Hans');
  $('#language span').textContent = text('English', '中文');
  $('h1').textContent = text('开源许可', 'Open-source licenses');
  document.title = $('h1').textContent + ' · StackIsle';
  $('#intro').textContent = text('感谢为栈屿提供代码、字体和工具的开源社区。', 'Thank you to the communities behind the code, fonts and tools in StackIsle.');
  input.placeholder = text('搜索名称、版本或许可标识', 'Name, version or license');
  input.setAttribute('aria-label', input.placeholder);
  $('#close').setAttribute('aria-label', text('关闭', 'Close'));
  $('#retry').textContent = $('#reload').textContent = text('重试', 'Try again');
  $('#credits').textContent = text('栈屿是基于 DSH Go 和 DeepSeek Harness 构建的独立项目。', 'StackIsle is an independent project built on DSH Go and DeepSeek Harness.');
  $('#host').textContent = text('iOS 源码', 'iOS source');
  $('#guest').textContent = text('沙箱源码', 'Sandbox source');
  if (groups.length) render();
  else $('#status').textContent = $('#retry').hidden ? text('正在加载目录…', 'Loading…') : text('无法加载目录，请检查网络。', 'Could not load the catalog. Check your connection.');
}

async function load() {
  $('#retry').hidden = true;
  localize();
  try {
    const catalog = await json('catalog.json');
    $('#version').textContent = catalog.version;
    groups = catalog.groups;
    input.disabled = false;
    render();
  } catch {
    $('#retry').hidden = false;
    localize();
  }
}

$('#language').onclick = () => { english = !english; localize(); };
$('#retry').onclick = load;
input.oninput = render;
load();
