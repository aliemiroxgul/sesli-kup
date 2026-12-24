// Çevrimdışı çalışma (taslak bölüm 11, Faz 8). Sunucu yok; uygulama bir kez açıldıktan sonra
// internetsiz de açılır. Sayfa her açılışta ağdan yenilenmeye çalışılır; ağ yoksa son kopya
// kullanılır. Derlenmiş dosyaların adları içerik özetini taşır, bu yüzden önbellekten
// verilmeleri her zaman doğrudur.
// Önbellek alanı sitenin tamamıyla (aynı adres) paylaşılır: yalnızca kendi önekimizdeki
// eski kayıtlar silinir.
const PREFIX = 'sesli-kup-';
const CACHE = `${PREFIX}v3`;
// './index.html' listede yok: bazı sunucular onu yönlendirir ve yönlendirilmiş yanıt sayfa
// açılışında kullanılamaz.
const SHELL = ['./', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Ses paketinin dizini değişebilir (yeni cümleler): önce ağ, olmazsa önbellek. Ses
  // dosyaları ve model aşağıda önbellekten verilir; ilk kullanımda saklanır.
  if (new URL(request.url).pathname.endsWith('/voice/index.json')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  // Sayfanın kendisi: önce ağ, olmazsa önbellek. Rapor sayfası kendi adıyla saklanır; yoksa
  // çevrimdışı açılışta ana ekranın yerine geçerdi.
  if (request.mode === 'navigate') {
    const page = /\/analiz\/(index\.html)?$/.test(new URL(request.url).pathname) ? './analiz/' : './';
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          if (response.ok) void caches.open(CACHE).then((cache) => cache.put(page, copy));
          return response;
        })
        .catch(async () => (await caches.match(page, { cacheName: CACHE })) ?? Response.error()),
    );
    return;
  }

  // Betikler, worker'lar, yazı tipleri: önce önbellek, yoksa ağdan alıp sakla.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
