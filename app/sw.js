// FrutiFit sin conexión. scripts/build_web.sh rellena VERSION, FILES y MOTOR al compilar.
const VERSION = '2.17.1+122-1797625644';
const FILES = ["./", "assets/AssetManifest.bin", "assets/AssetManifest.bin.json", "assets/assets/icon/alt_fresa.png", "assets/assets/icon/alt_limon.png", "assets/assets/icon/alt_naranja.png", "assets/assets/icon/alt_tomate.png", "assets/assets/images/mascota_fresa.png", "assets/assets/images/mascota_limon.png", "assets/assets/images/mascota_naranja.png", "assets/assets/images/mascota.png", "assets/assets/sounds/boing.wav", "assets/assets/sounds/ding.wav", "assets/assets/sounds/drop.wav", "assets/assets/sounds/fanfare.wav", "assets/assets/sounds/go.wav", "assets/assets/sounds/pop.wav", "assets/assets/sounds/rest.wav", "assets/assets/sounds/set.wav", "assets/assets/sounds/success.wav", "assets/assets/sounds/tick.wav", "assets/FontManifest.json", "assets/fonts/fallback/Roboto-Regular.ttf", "assets/fonts/MaterialIcons-Regular.otf", "assets/packages/flutter_local_notifications_web/web/notifications_service_worker.js", "assets/packages/flutter_map/lib/assets/flutter_map_logo.png", "assets/packages/flutter_map/lib/assets/fonts/icons/AttributionLayerInfoIcons.ttf", "assets/packages/material_ui/shaders/ink_sparkle.frag", "assets/packages/wakelock_plus/assets/no_sleep.js", "assets/packages/youtube_player_iframe/assets/player.html", "assets/shaders/ink_sparkle.frag", "assets/shaders/stretch_effect.frag", "favicon.png", "flutter_bootstrap.js", "flutter.js", "icons/apple-touch-icon.png", "icons/Icon-192.png", "icons/Icon-512.png", "icons/Icon-maskable-192.png", "icons/Icon-maskable-512.png", "main.dart.js", "manifest.json", "version.json"];
const CACHE = 'frutifit-' + VERSION;
const FONTS = 'frutifit-fuentes';
// El motor gráfico (canvaskit, unos 7 MB) solo cambia al actualizar Flutter:
// va en su propia caché y no se vuelve a bajar con cada versión de la app.
const MOTOR = 'frutifit-motor-a804b261645ef8c13eb3d5c44a5c2fb0340c5539';
// Solo la variante que usa este navegador (Chrome y Edge usan la suya).
const CHROMIUM = !!(self.navigator && self.navigator.userAgentData);
const MOTOR_FILES = CHROMIUM
  ? ['canvaskit/chromium/canvaskit.js', 'canvaskit/chromium/canvaskit.wasm']
  : ['canvaskit/canvaskit.js', 'canvaskit/canvaskit.wasm'];

self.addEventListener('install', (e) => {
  // cache: 'reload' baja cada archivo de internet de verdad; sin esto el
  // navegador daba su copia de hace minutos y se guardaba la versión vieja.
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => caches.open(MOTOR))
    .then((m) => Promise.all(MOTOR_FILES.map((f) => m.match(f).then((hit) =>
      hit ? null : m.add(new Request(f, { cache: 'reload' }))))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => (k.startsWith('frutifit-') || k.startsWith('midia-')) && k !== CACHE && k !== FONTS && k !== MOTOR)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fuentes de Google (emojis, letras): no cambian, primero la copia.
  if (url.host === 'fonts.gstatic.com' || url.host === 'fonts.googleapis.com') {
    e.respondWith(caches.open(FONTS).then((c) => c.match(req).then((hit) => hit ||
      fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== self.location.origin) return; // mapas, rutas, vídeos: siempre de internet

  // El motor: primero la copia guardada (se guarda la primera vez que se usa).
  if (url.pathname.includes('/canvaskit/')) {
    e.respondWith(caches.open(MOTOR).then((m) => m.match(req, { ignoreSearch: true }).then((hit) => hit ||
      fetch(req).then((res) => { if (res.ok) m.put(req, res.clone()); return res; }))));
    return;
  }

  // La app: la versión del archivo instalada; sin red, si no, la de internet.
  e.respondWith(caches.open(CACHE).then((c) => {
    const key = req.mode === 'navigate' ? new URL('./', self.location).href : req;
    return c.match(key, { ignoreSearch: true }).then((hit) => hit ||
      fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }));
  }));
});

// Al tocar un aviso (comida, agua, entreno), abre FrutiFit o vuelve a ella.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) return c.focus();
    }
    return self.clients.openWindow(self.registration.scope);
  })());
});
