// Rendert het app-icoon (SVG) naar een PNG van 1024 px met transparante achtergrond.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const svg = fs.readFileSync(path.resolve(__dirname, '../mac/build/icon.svg'), 'utf8');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  await page.setContent('<html><body style="margin:0;background:transparent">' + svg + '</body></html>');
  await page.screenshot({ path: path.resolve(__dirname, '../mac/build/icon-1024.png'), omitBackground: true, clip: { x: 0, y: 0, width: 1024, height: 1024 } });
  await browser.close();
  console.log('icon rendered');
})();
