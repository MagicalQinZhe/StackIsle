'use strict';

// Static page only. Do not add analytics, remote fonts, or third-party scripts.
// Only the ID and a display label survive setup. Neither is sent to the server.
const copy = {
  en: ['StackIsle', 'Open StackIsle', 'Tap Share in Safari and choose Add to Home Screen.', 'Check the name and icon, then tap Add.', 'If nothing happens, tap below to open the app.', 'To add an icon, open an app in StackIsle and choose More → Add to Home Screen.'],
  'zh-Hans': ['栈屿', '打开栈屿', '轻点 Safari 的「共享」，选择「添加到主屏幕」。', '确认名称和图标，轻点「添加」。', '如果没有自动打开，请轻点下方按钮。', '请在栈屿中打开沙箱应用，选择「更多 → 添加到主屏幕」。'],
  'zh-Hant': ['棧嶼', '打開棧嶼', '輕點 Safari 的「分享」，選擇「加入主畫面」。', '確認名稱和圖示，輕點「加入」。', '若未自動打開，請輕點下方按鈕。', '請在棧嶼中打開沙箱 App，選擇「更多 → 加入主畫面」。'],
  ja: ['StackIsle', 'StackIsle を開く', 'Safari の「共有」から「ホーム画面に追加」を選びます。', '名前とアイコンを確認し、「追加」をタップします。', '自動で開かない場合は下のボタンをタップしてください。', 'StackIsle でアプリを開き、「その他」→「ホーム画面に追加」を選んでください。'],
  ko: ['StackIsle', 'StackIsle 열기', 'Safari 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요.', '이름과 아이콘을 확인하고 ‘추가’를 탭하세요.', '자동으로 열리지 않으면 아래 버튼을 탭하세요.', 'StackIsle에서 앱을 열고 ‘더 보기 → 홈 화면에 추가’를 선택하세요.'],
  de: ['StackIsle', 'StackIsle öffnen', 'Wähle in Safari „Teilen“ und „Zum Home-Bildschirm“.', 'Prüfe Name und Symbol und tippe auf „Hinzufügen“.', 'Falls die App nicht startet, tippe auf die Taste unten.', 'Öffne die App in StackIsle und wähle „Mehr → Zum Home-Bildschirm“.'],
  es: ['StackIsle', 'Abrir StackIsle', 'En Safari, toca Compartir y elige Añadir a pantalla de inicio.', 'Comprueba el nombre y el icono y toca Añadir.', 'Si la app no se abre, toca el botón de abajo.', 'Abre la app en StackIsle y elige Más → Añadir a pantalla de inicio.'],
  fr: ['StackIsle', 'Ouvrir StackIsle', 'Dans Safari, touchez Partager, puis Sur l’écran d’accueil.', 'Vérifiez le nom et l’icône, puis touchez Ajouter.', 'Si l’app ne s’ouvre pas, touchez le bouton ci-dessous.', 'Ouvrez l’app dans StackIsle, puis choisissez Plus → Sur l’écran d’accueil.']
};
const locale = navigator.language;
const language = /^zh/i.test(locale) ? (/Hant|TW|HK|MO/i.test(locale) ? 'zh-Hant' : 'zh-Hans') : locale.split('-')[0];
const [brand, open, share, add, retry, invalid] = copy[language] || copy.en;
document.documentElement.lang = copy[language] ? language : 'en';

function parseFragment(fragment) {
  const fields = fragment.split('.');
  const setup = fields.length === 4 && fields[0] === 'add';
  if (!setup && fields.length > 2) return null;
  const id = fields[setup ? 1 : 0];
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) return null;
  // Neither the scheme nor the destination can be supplied by the visitor.
  const url = 'zinqhe.stackisle.sandbox://app/' + id;
  if (fields.length === 1) return { id, url }; // Original bookmarks have no label.
  const title = fields[setup ? 2 : 1];
  if (title.length > 1368 || !/^[A-Za-z0-9+/]+={0,2}$/.test(title)) return null;
  try {
    const bytes = Uint8Array.from(atob(title), c => c.charCodeAt(0));
    const name = new TextDecoder('utf-8', {fatal: true}).decode(bytes).trim();
    if (!name || bytes.length > 1024) return null;
    if (!setup) return { id, url, name };
    const png = fields[3];
    if (png.length > 349528 || !png.startsWith('iVBORw0KGgo') ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(png) || atob(png).length > 262144) return null;
    return { id, url, name, bookmark: '#' + id + '.' + title, icon: 'data:image/png;base64,' + png };
  } catch {
    return null;
  }
}

let standaloneTarget;
let pendingTarget;
let lastAttempt = 0;
function openApp(url) {
  if (document.visibilityState === 'hidden') {
    pendingTarget = url;
    return;
  }
  pendingTarget = null;
  lastAttempt = Date.now();
  location.replace(url);
}

function showPage() {
  standaloneTarget = pendingTarget = null;
  const app = parseFragment(location.hash.slice(1));
  const hint = document.querySelector('#hint');
  const link = document.querySelector('a');
  const list = document.querySelector('ol');
  const icon = document.querySelector('#icon');
  const title = document.querySelector('h1');
  const setup = !!app?.icon;
  document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(el => el.remove());
  document.querySelector('#logo').toggleAttribute('hidden', setup);
  icon.hidden = list.hidden = !setup;
  link.hidden = !app;
  title.textContent = setup ? app.name : brand;
  document.title = app?.name || brand;
  hint.textContent = !app ? invalid : setup ? brand : retry;
  if (!app) {
    link.removeAttribute('href');
    return;
  }
  link.textContent = app.name ? open + ' · ' + app.name : open;
  link.href = app.url;
  link.className = setup ? '' : 'primary';
  if (setup) {
    history.replaceState(null, '', app.bookmark);
    const artwork = document.createElement('link');
    artwork.rel = 'apple-touch-icon';
    artwork.setAttribute('sizes', '180x180');
    artwork.href = icon.src = app.icon;
    document.head.append(artwork);
    list.children[0].textContent = share;
    list.children[1].textContent = add;
  } else {
    // A browser may require a tap. Leave the ordinary link visible in that case.
    if (navigator.standalone || window.matchMedia('(display-mode: standalone)').matches) {
      standaloneTarget = app.url;
    }
    openApp(app.url);
  }
}

window.addEventListener('hashchange', showPage);
// Tapping a running Home Screen web app resumes its existing document.
// Never redirect when returning to an ordinary Safari tab or the setup screen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (pendingTarget) openApp(pendingTarget);
  else if (standaloneTarget && Date.now() - lastAttempt > 1500) openApp(standaloneTarget);
});
showPage();
// Best effort only. With an empty cache (including a new standalone web app)
// GitHub Pages serves exactly the same launch path over HTTPS.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./worker.js').catch(() => {});
