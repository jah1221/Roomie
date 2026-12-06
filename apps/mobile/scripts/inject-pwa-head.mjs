import fs from 'node:fs';
import path from 'node:path';

const distHtmlPath = path.resolve(process.cwd(), 'dist', 'index.html');

if (!fs.existsSync(distHtmlPath)) {
  console.error(`[inject-pwa-head] Missing ${distHtmlPath}`);
  process.exit(1);
}

const pwaHeadTags = `
  <meta name="description" content="Fair shared cleaning schedules, AI class schedule scanning, and homeowner monitoring for dorms and boarding houses." />
  <link rel="manifest" href="/manifest.json" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="Roomie" />
  <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800&display=swap" rel="stylesheet" />
`;

let html = fs.readFileSync(distHtmlPath, 'utf8');

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaHeadTags}</head>`);
  fs.writeFileSync(distHtmlPath, html, 'utf8');
  console.log('[inject-pwa-head] Injected PWA manifest, icons, and meta tags into dist/index.html');
} else {
  console.log('[inject-pwa-head] PWA manifest tag already present in dist/index.html');
}
