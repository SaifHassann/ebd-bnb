import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import sharp from 'sharp';
import { emailTemplate, emailTypes } from '../server/src/providers/email/template.js';
const directory = fileURLToPath(new URL('../docs/screenshots/emails/', import.meta.url));
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const manifest = [];
try {
  const page = await browser.newPage();
  for (const type of Object.keys(emailTypes)) {
    const email = emailTemplate({ type, link: 'https://ebdbnb.example/inbox' });
    await writeFile(
      directory + type + '.html',
      await format(email.html, { ...(await resolveConfig('package.json')), parser: 'html' }),
    );
    await writeFile(directory + type + '.txt', email.text + '\n');
    for (const width of [375, 640]) {
      await page.setViewportSize({ width, height: 900 });
      await page.setContent(email.html);
      const dimensions = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        heading: document.querySelector('h1').textContent,
        link: document.querySelector('a').getBoundingClientRect().height,
      }));
      if (dimensions.width !== width || dimensions.link < 44)
        throw new Error(`${type}: invalid email geometry`);
      const file = `${type}-${width}.png`;
      await page.screenshot({ path: directory + file, fullPage: true });
      manifest.push({ type, width, file, ...dimensions });
    }
  }
  await writeFile(
    directory + 'manifest.json',
    await format(
      JSON.stringify({
        layout: 'Responsive shared HTML with plain-text alternatives',
        captures: manifest,
      }),
      { ...(await resolveConfig('package.json')), parser: 'json' },
    ),
  );
  for (const width of [375, 640]) {
    const files = manifest.filter((row) => row.width === width);
    const tiles = await Promise.all(
      files.map(async (row, i) => ({
        input: await sharp(directory + row.file)
          .resize({ width: 160, height: 240, fit: 'contain', background: '#FAF7F2' })
          .toBuffer(),
        left: (i % 7) * 160,
        top: Math.floor(i / 7) * 240,
      })),
    );
    await sharp({
      create: {
        width: 1120,
        height: Math.ceil(files.length / 7) * 240,
        channels: 3,
        background: '#ffffff',
      },
    })
      .composite(tiles)
      .png()
      .toFile(directory + `contact-sheet-${width}.png`);
  }
  console.log(
    `Rendered ${Object.keys(emailTypes).length} email types: HTML, text and ${manifest.length} responsive captures.`,
  );
} finally {
  await browser.close();
}
