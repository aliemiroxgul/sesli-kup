import { LESSONS } from '../lessons/types';
import { loadProgress } from '../learn/progress';
import { applySettings, modeHref, saveSettings, type AppSettings, type AppMode } from './settings';

const paths: Record<string, string> = {
  home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  cube: 'm12 3 9 5v8l-9 5-9-5V8Zm0 0v10m9-5-9 5-9-5m9 5v8',
  learn: 'm2 8 10-5 10 5-10 5Zm4 2v7c3 3 9 3 12 0v-7m4-2v8',
  play: 'm9 5 11 7-11 7Z',
  guide: 'M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1m0-15c3-2 6-2 10-1v15c-4-1-7-1-10 1Zm0 0v15',
  settings: 'M9 4h6l1 3 3 1 1 3v2l-1 3-3 1-1 3H9l-1-3-3-1-1-3v-2l1-3 3-1Zm6 8a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  back: 'M19 12H5m6-6-6 6 6 6',
  sound: 'm11 4-6 5H2v6h3l6 5Zm4 4c3 2 3 6 0 8m3-11c5 4 5 10 0 14',
  check: 'm5 12 4 4L19 6',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3Zm13 6a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  hand: 'M8 13V5a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v10c0 4-3 6-7 6-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-3l2 3',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m4-4c1-2 2-4 4-4h3m-4-4 4 4-4 4',
  reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  pause: 'M8 5v14M16 5v14',
  step: 'm5 5 10 7-10 7ZM19 5v14',
  loading: 'M20 12a8 8 0 1 1-5-7',
};
export function icon(name: string, className = ''): string {
  return `<svg class="icon ${className}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] ?? paths.cube}"/></svg>`;
}
const logo = `<span class="brand-mark" aria-hidden="true">${'<i></i>'.repeat(9)}</span><span>Sesli Küp<span class="brand-caption">Birlikte yapabiliriz.</span></span>`;

export function createShell(params: URLSearchParams, settings: AppSettings, session?: AppMode): void {
  const link = (mode: AppMode) => modeHref(mode, params);
  const persistent = new URLSearchParams({ menu: '' });
  if (params.has('yapay')) persistent.set('yapay', '');
  if (params.has('dokulu')) persistent.set('dokulu', '');
  const menuLink = (hash: string) => session ? `?${persistent.toString()}${hash}` : hash;
  const nav = (id: string, title: string, symbol: string) => `<a class="nav-link" aria-label="${title}" data-nav="${id}" href="${menuLink(id === 'home' ? '#ana-menu' : `#${id}`)}">${icon(symbol)}<span>${title}</span></a>`;
  document.body.innerHTML = `
    <a class="skip-link" href="#main">İçeriğe geç</a>
    <div class="app-layout ${session ? 'is-session' : ''}">
      <aside class="sidebar" aria-label="Uygulama menüsü">
        <a class="brand" href="${menuLink('#ana-menu')}" aria-label="Sesli Küp ana menü">${logo}</a>
        <nav class="navigation" aria-label="Ana gezinme">
          ${nav('home', 'Ana menü', 'home')}
          <a class="nav-link ${session === 'coz' ? 'active' : ''}" href="${link('coz')}">${icon('cube')}<span>Küpü çöz</span></a>
          <a class="nav-link ${session === 'ogren' ? 'active' : ''}" href="${link('ogren')}">${icon('learn')}<span>Öğren</span></a>
          <a class="nav-link ${session === 'sanal' ? 'active' : ''}" href="${link('sanal')}">${icon('play')}<span>Sanal küp</span></a>
          <span class="nav-divider"></span>
          ${nav('rehber', 'Kullanım rehberi', 'guide')}
          ${nav('ayarlar', 'Ayarlar', 'settings')}
        </nav>
        <div class="sidebar-note">${icon('sound')}<p>Görmek zorunda değilsin.<br>Dinle, dokun, birlikte çöz.</p></div>
        <div class="sidebar-bottom"><span class="color-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Her hamlede yanında.</span></div>
      </aside>
      <div class="workspace">
        <header class="topbar"><span id="page-location">Ana menü</span><span class="topbar-note">${icon('sound')} Türkçe sesli rehber</span></header>
        <main id="main" tabindex="-1">${session ? sessionMarkup(session, menuLink('#ana-menu')) : ''}</main>
        ${session ? '' : '<footer class="page-footer"><span>Senin hızında. Senin küpünle.</span><span>3 × 3 küpler için tasarlandı</span></footer>'}
      </div>
    </div>`;

  document.querySelector<HTMLAnchorElement>('.skip-link')!.addEventListener('click', (event) => {
    event.preventDefault();
    document.querySelector<HTMLElement>('#main')!.focus();
  });

  if (session) {
    const name = { coz: 'Küpü çöz', ogren: 'Öğren', demo: 'Kamerasız dene', deney: 'Kamera deney alanı', sanal: 'Sanal küp' }[session];
    document.querySelector('#page-location')!.textContent = name;
    document.title = `${name} · Sesli Küp`;
    return;
  }

  const main = document.querySelector<HTMLElement>('#main')!;
  const render = (focus = false) => {
    const route = location.hash === '#rehber' ? 'rehber' : location.hash === '#ayarlar' ? 'ayarlar' : 'home';
    document.querySelector('#page-location')!.textContent = { home: 'Ana menü', rehber: 'Kullanım rehberi', ayarlar: 'Ayarlar' }[route];
    document.querySelectorAll<HTMLAnchorElement>('[data-nav]').forEach((node) => {
      const active = node.dataset.nav === route;
      node.classList.toggle('active', active);
      if (active) node.setAttribute('aria-current', 'page'); else node.removeAttribute('aria-current');
    });
    main.innerHTML = route === 'rehber' ? guideMarkup(link) : route === 'ayarlar' ? settingsMarkup(settings) : homeMarkup(link);
    document.title = `${route === 'home' ? 'Ana menü' : route === 'rehber' ? 'Kullanım rehberi' : 'Ayarlar'} · Sesli Küp`;
    if (route === 'ayarlar') bindSettings(main, settings);
    if (focus) { main.focus(); window.scrollTo({ top: 0 }); }
  };
  window.addEventListener('hashchange', () => render(true));
  render();
}

function homeMarkup(link: (mode: AppMode) => string): string {
  let completed = 0;
  try { completed = new Set(loadProgress(localStorage).passed.filter(id => LESSONS.some(lesson => lesson.id === id))).size; } catch { /* Storage may be disabled. */ }
  return `<section class="home-hero" aria-labelledby="home-title">
    <div class="hero-copy"><h1 id="home-title">Bir küp.<br>Birlikte, <span>bin olasılık.</span></h1>
      <p>Küpünü eline al. Sesli yönlendirmeleri takip et.<br class="desktop-break"> Her hamleyi birlikte çözelim.</p>
      <div class="hero-actions"><a class="button primary" href="${link('coz')}">${icon('cube')} Küpü çözmeye başla ${icon('arrow')}</a><a class="text-link" href="#rehber">Nasıl çalışır? ${icon('arrow')}</a></div>
      <span class="hero-note">${icon('sound')} Ekrana bakmadan da yapabilirsin.</span>
    </div>
    <div class="hero-art"><img src="./art/cube-hero.webp" width="800" height="800" alt="" fetchpriority="high"><span class="art-caption"><span class="tiny-dot"></span> Sen çevir. Biz yol gösterelim.</span></div>
  </section>
  <section class="start-section" aria-labelledby="start-title"><div class="section-heading"><h2 id="start-title">Bugün ne yapmak istersin?</h2><span>Kendi hızında ilerle.</span></div>
    <div class="path-grid">
      <a class="learn-path" href="${link('ogren')}"><span class="path-icon green">${icon('learn')}</span><div><h3>Çözmeyi öğren</h3><p>İlk hamleden son kata, adım adım.<br>8 dersle kendi başına çözmeye hazırlan.</p><span class="path-link">${completed > 0 ? 'Öğrenmeye devam et' : 'İlk dersine başla'} ${icon('arrow')}</span></div><div class="lesson-track" aria-label="${completed} / 8 ders tamamlandı">${LESSONS.map(l => `<i class="${isPassed(l.id) ? 'done' : ''}"></i>`).join('')}<span>${completed > 0 ? `${completed} / 8 ders tamamlandı` : 'Her şey ilk hamleyle başlar.'}</span></div></a>
      <a class="demo-path" href="${link('sanal')}"><span class="path-icon amber">${icon('play')}</span><div><h3>Sanal küple dene</h3><p>Çevir, karıştır, çözümü 3D izle.<br>Gerçek küp veya kamera gerekmez.</p><span class="path-link">Sanal küpü aç ${icon('arrow')}</span></div><span class="demo-label">Hamleleri dokunarak keşfet</span></a>
    </div>
  </section>
  <a class="help-strip" href="#rehber"><span class="help-symbol">${icon('hand')}</span><div><strong>İlk kez mi buradasın?</strong><span>Dokunuşları ve küpünü nasıl tutacağını birlikte keşfedelim.</span></div><span class="help-action">Rehbere göz at ${icon('arrow')}</span></a>`;
}

function isPassed(id: number): boolean {
  try { return loadProgress(localStorage).passed.includes(id); } catch { return false; }
}

function guideMarkup(link: (mode: AppMode) => string): string {
  return `<div class="content-page guide-page"><div class="page-intro"><h1>Birlikte başlayalım.</h1><p>Küpün elinde, rehberin yanında.<br>Bilmen gerekenler burada.</p></div>
    <section class="guide-start"><h2>Üç adımda hazırsın.</h2><ol class="setup-steps"><li><span class="step-number">1</span><div><h3>Rahatça yerleş</h3><p>Telefonunu sabit bir yere koy. Aydınlık bir ortamda küpü iki elinle yanlarından tut.</p></div></li><li><span class="step-number">2</span><div><h3>Küpünü kameraya göster</h3><p>“Küpü çöz” modunu açıp büyük alana dokun. Kamera iznini ver; sesli rehber altı yüzü sırayla göstermen için yardımcı olacak.</p></div></li><li><span class="step-number">3</span><div><h3>Dinle ve çevir</h3><p>Yönlendirmeleri kendi hızında uygula. Talimatı kaçırırsan bir kez dokunarak yeniden dinleyebilirsin.</p></div></li></ol></section>
    <section class="gesture-guide"><h2>Üç hareket, bütün kontrol.</h2><p>Çözüm ve ders ekranındaki büyük dokunma alanını kullan.</p><dl class="gesture-list"><div><dt>Bir kez dokun <kbd>R</kbd></dt><dd>Tarama sırasında başlatır; rehberli çözümde talimatı tekrarlar.</dd></div><div><dt>İki kez dokun <kbd>Enter</kbd></dt><dd>Hamleyi yaptığını bildirir, sıradaki adıma geçer. Boşluk tuşunu da kullanabilirsin.</dd></div><div><dt>Basılı tut <kbd>N</kbd></dt><dd>Bulunduğun adım için yardım ve tutuş bilgisini dinlersin.</dd></div></dl></section>
    <section class="guide-faq"><h2>Aklında bir şey mi var?</h2><details><summary>Kamera açılmazsa ne yapabilirim?</summary><p>Tarayıcının site izinlerinden kamera erişimini aç. Kamerayı kullanan başka bir uygulama varsa kapatıp yeniden dene. Kamerasız denemek için “Önce bir dene” bölümünü kullanabilirsin.</p></details><details><summary>Dokulu küp kullanabilir miyim?</summary><p>Evet. Ayarlar → Küp tipi bölümünden “Dokulu küp” seç. Sesli talimatlar dokulu küp profiline göre verilir. Standart 3×3 küpler de desteklenir.</p></details><details><summary>Öğrenme ilerlemem kaybolur mu?</summary><p>Tamamladığın dersler bu tarayıcıda saklanır. Aynı cihaz ve tarayıcıyla geri geldiğinde devam edebilirsin. Tarayıcı verilerini temizlemek ilerlemeyi de siler.</p></details><details><summary>Kamerasız denemek için ne gerekir?</summary><p>Çözülmüş bir 3×3 küple başla. Rehber önce küpünü karıştırmanı, ardından adım adım çözmeni ister. Bu mod kamera kullanmaz; yaptığın hamleyi sen onaylarsın.</p></details></section>
    <div class="guide-cta"><p>Hazırsan ilk hamleyi birlikte yapalım.</p><a class="button primary" href="${link('coz')}">Küpü çözmeye başla ${icon('arrow')}</a></div>
    <a class="lab-link" href="${link('sanal')}">${icon('cube')} Gerçek küp olmadan 3D sanal küple dene ${icon('arrow')}</a>
    <a class="lab-link" href="${link('demo')}">${icon('sound')} Elindeki küple kamerasız sesli demo ${icon('arrow')}</a>
    <a class="lab-link" href="${link('deney')}">${icon('camera')} Kamera deney alanını aç ${icon('arrow')}</a>
  </div>`;
}

function settingsMarkup(settings: AppSettings): string {
  const toggle = (key: 'speech' | 'largeText' | 'reducedMotion', title: string, description: string) => `<label class="setting-row" for="${key}"><span><strong>${title}</strong><span>${description}</span></span><input class="switch" type="checkbox" id="${key}" name="${key}" ${settings[key] ? 'checked' : ''}></label>`;
  return `<div class="content-page settings-page"><div class="page-intro"><h1>Tam sana göre.</h1><p>Küpünü ve deneyimini kendine göre ayarla.</p></div>
    <form id="settings-form"><section class="setting-group"><h2>Sesli rehber</h2>${toggle('speech', 'Sesli anlatım', 'Yönlendirmeleri Türkçe sesle dinle. Kapalıyken ekrandaki yazıyla devam edersin.')}<p class="setting-note">Kamera hizalama ve onay tonları açık kalır.</p></section>
    <section class="setting-group"><h2>Küpün</h2><fieldset class="profile-field"><legend>Küp tipi</legend><label class="profile-option"><input type="radio" name="profile" value="standard" ${settings.profile === 'standard' ? 'checked' : ''}><span>${icon('cube')}<strong>Standart küp</strong><span>Altı renkli, klasik 3 × 3 küp</span></span></label><label class="profile-option"><input type="radio" name="profile" value="textured" ${settings.profile === 'textured' ? 'checked' : ''}><span>${icon('hand')}<strong>Dokulu küp</strong><span>Yüzleri dokunarak ayırt edilen küp</span></span></label></fieldset></section>
    <section class="setting-group"><h2>Görünüm ve erişilebilirlik</h2>${toggle('largeText', 'Büyük yazılar', 'Metinleri ve yönlendirmeleri daha rahat oku.')}${toggle('reducedMotion', 'Hareketi azalt', 'Dekoratif animasyonları ve geçişleri kapat.')}</section></form>
    <div class="save-status" role="status" aria-live="polite">${icon('check')}<span id="settings-status">Değişikliklerin bu cihazda otomatik kaydedilir.</span></div><p class="settings-privacy">Ayarların, ders ilerlemen ve ana ekrandaki hesaplar yalnızca bu tarayıcıda saklanır.</p>
  </div>`;
}

function bindSettings(main: HTMLElement, settings: AppSettings): void {
  main.querySelector('#settings-form')!.addEventListener('change', () => {
    const form = main.querySelector<HTMLFormElement>('#settings-form')!;
    const data = new FormData(form);
    settings.speech = data.has('speech');
    settings.largeText = data.has('largeText');
    settings.reducedMotion = data.has('reducedMotion');
    settings.profile = data.get('profile') === 'textured' ? 'textured' : 'standard';
    applySettings(settings);
    const saved = saveSettings(settings);
    main.querySelector('#settings-status')!.textContent = saved ? 'Ayarların kaydedildi.' : 'Bu tarayıcı kayda izin vermiyor. Ayarların bu sayfada geçerli; yenilersen sıfırlanır.';
  });
}

function sessionMarkup(mode: AppMode, home: string): string {
  if (mode === 'sanal') return '<div id="virtual-root" aria-busy="true"><p class="virtual-loading" role="status">3D küp hazırlanıyor…</p></div>';
  const title = { coz: 'Küpü birlikte çözelim.', ogren: 'Her derste bir adım ileri.', demo: 'Dinle, çevir, keşfet.', deney: 'Kameranın gördüğü küp.' }[mode];
  const subtitle = mode === 'demo' ? 'Çözülmüş bir küple başla. Bu mod kamera kullanmaz.' : mode === 'ogren' ? 'Dersini sesli rehberle, kendi hızında tamamla.' : mode === 'deney' ? 'Küpünü kameraya göstererek algılamayı dene.' : 'Küpünü hazırla. Başlamak için büyük alana dokun.';
  return `<section class="session-page"><div class="session-heading"><a class="text-link" href="${home}">${icon('back')} Ana menü</a><h1>${title}</h1><p>${subtitle}</p></div>
    <button id="surface" type="button" aria-label="Küp kontrol alanı. Bir dokunuş: başlat veya tekrarla. Çift dokunuş: devam. Basılı tut: yardım."><span class="stage" aria-hidden="true"><span class="object">${'<span class="tile"></span>'.repeat(9)}</span><canvas id="view" width="640" height="480"></canvas><span id="net"></span></span><span id="caption" aria-hidden="true"></span></button>
    <div class="session-controls" aria-label="Küp kontrolleri"><button type="button" data-gesture="tap">${icon('sound')} Tekrarla <kbd>R</kbd></button><button type="button" data-gesture="doubleTap">Devam et ${icon('arrow')} <kbd>Enter</kbd></button><button type="button" data-gesture="longPress">${icon('guide')} Yardım <kbd>N</kbd></button></div><p class="session-tip">Büyük alana tek dokun: başlat / tekrarla · çift dokun: devam · basılı tut: yardım</p><section id="transcript" class="transcript" hidden><h2>Yazılı yönlendirmeler</h2><p>Sesli anlatım kapalı. Önceki mesajlarını buradan okuyabilirsin.</p><div id="transcript-lines" role="log" aria-label="Yönlendirme geçmişi" aria-live="polite" aria-relevant="additions"></div></section></section>`;
}
