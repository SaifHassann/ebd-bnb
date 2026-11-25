import { mkdir, readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from 'dotenv';
import sharp from 'sharp';
import { processPhoto } from '../backend/providers/storage/images.js';

export const photoQueries = [
  'apartment interior',
  'living room',
  'bedroom',
  'kitchen',
  'beach villa',
  'pool villa',
  'desert camp',
  'Nubian guesthouse',
  'Berlin apartment',
  'rooftop terrace',
  'country cottage',
  'courtyard house',
];
const cache = resolve('.cache/photos');
const assets = resolve('backend/seed/assets/photos');
const licenses = new Set(['cc0', 'pdm', 'by']);
const safeId = /^[a-z0-9-]+$/;

export function searchUrl(provider, query, key) {
  const url = new URL(
    provider === 'Pixabay' ? 'https://pixabay.com/api/' : 'https://api.openverse.org/v1/images/',
  );
  const parameters =
    provider === 'Pixabay'
      ? {
          key,
          q: query,
          image_type: 'photo',
          orientation: 'horizontal',
          min_width: '1200',
          safesearch: 'true',
          per_page: '30',
        }
      : {
          q: query,
          license: 'cc0,pdm,by',
          license_type: 'commercial,modification',
          aspect_ratio: 'wide',
          category: 'photograph',
          mature: 'false',
          page_size: '20',
        };
  url.search = new URLSearchParams(parameters).toString();
  return url;
}

export function normalizePhotos(provider, body, query) {
  if (provider === 'Pixabay')
    return (body.hits ?? []).map((photo) => ({
      id: `pixabay-${photo.id}`,
      provider,
      source: 'Pixabay',
      query,
      title: photo.tags,
      author: photo.user,
      sourceUrl: photo.pageURL,
      downloadUrl: photo.largeImageURL,
      license: 'Pixabay Content License',
      licenseUrl: 'https://pixabay.com/service/license-summary/',
    }));
  return (body.results ?? [])
    .filter((photo) => licenses.has(photo.license))
    .map((photo) => ({
      id: `openverse-${photo.id}`,
      provider,
      source: photo.source,
      query,
      title: photo.title,
      author: photo.creator,
      sourceUrl: photo.foreign_landing_url,
      downloadUrl: photo.url,
      licenseCode: photo.license,
      license:
        photo.license === 'by'
          ? `CC BY ${photo.license_version}`
          : photo.license === 'cc0'
            ? `CC0 ${photo.license_version || '1.0'}`
            : `Public Domain Mark ${photo.license_version || '1.0'}`,
      licenseUrl: photo.license_url,
    }));
}

async function response(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
    throw new Error('Photo sources must use public HTTPS URLs without credentials.');
  const result = await fetch(parsed, {
    signal: AbortSignal.timeout(30000),
    headers: { 'User-Agent': 'ebd-bnb-university-photo-curation/1.0' },
  });
  if (!result.ok)
    throw new Error(
      `Photo provider returned HTTP ${result.status}. Stop and check access or Retry-After before resuming.`,
    );
  return result;
}

async function loadJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
}

async function discover(query) {
  config({ path: new URL('../backend/.env', import.meta.url), quiet: true });
  const provider = process.env.PIXABAY_API_KEY ? 'Pixabay' : 'Openverse';
  await mkdir(cache, { recursive: true });
  const candidates = await loadJson(resolve(cache, 'candidates.json'), []);
  const queries = query ? [query] : photoQueries;
  for (const [index, term] of queries.entries()) {
    console.log(`Review candidates: ${provider} / ${term}`);
    const searchCache = resolve(
      cache,
      `${provider.toLowerCase()}-${term.replace(/[^a-z0-9]+/gi, '-')}.json`,
    );
    let photos = await loadJson(searchCache, null);
    if (!photos) {
      if (index) await delay(15000);
      photos = normalizePhotos(
        provider,
        await (await response(searchUrl(provider, term, process.env.PIXABAY_API_KEY))).json(),
        term,
      );
      // Cache metadata, never the authenticated request URL or API key.
      await writeFile(searchCache, JSON.stringify(photos, null, 2));
    }
    for (const photo of photos) {
      if (!safeId.test(photo.id) || candidates.some(({ id }) => id === photo.id)) continue;
      if (!photo.author || !photo.sourceUrl || !photo.licenseUrl) continue;
      console.log(`Downloading ${photo.id}`);
      const result = await response(photo.downloadUrl);
      const chunks = [];
      let bytes = 0;
      for await (const chunk of result.body) {
        bytes += chunk.length;
        if (bytes > 20 * 1024 * 1024) throw new Error('Photo exceeds the 20 MB acquisition limit.');
        chunks.push(chunk);
      }
      const input = Buffer.concat(chunks);
      const metadata = await sharp(input).metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(metadata.format) ||
        metadata.width < 1000 ||
        metadata.width <= metadata.height
      )
        continue;
      const file = `${photo.id}.webp`;
      const [master] = await processPhoto(input, { widths: [1600], maxBytes: 20 * 1024 * 1024 });
      await writeFile(resolve(cache, file), master.data);
      candidates.push({ ...photo, file });
      await writeFile(resolve(cache, 'candidates.json'), JSON.stringify(candidates, null, 2));
      console.log(`Candidate ${photo.id}: ${photo.title}`);
    }
  }
  console.log(
    `${candidates.length} landscape candidates in .cache/photos. Visually review every file before --accept; no assets were published.`,
  );
}

export function reviewedPhotos(candidates, review) {
  const decisions = [...review.accepted, ...review.rejected];
  if (
    decisions.length !== candidates.length ||
    new Set(decisions.map(({ id }) => id)).size !== candidates.length ||
    candidates.some(({ id }) => !decisions.some((decision) => decision.id === id))
  )
    throw new Error('Record exactly one accept/reject decision for every downloaded candidate.');
  if (review.rejected.some(({ reason }) => !reason?.trim()))
    throw new Error('Every rejection needs a reason.');
  return review.accepted.map((decision) => {
    const photo = candidates.find(({ id }) => id === decision.id);
    if (
      !safeId.test(photo.id) ||
      !decision.caption?.trim() ||
      !decision.types?.length ||
      decision.licenseCheckedAtSource !== true ||
      decision.visualReview !== 'property; no identifiable people; no watermark; good quality'
    )
      throw new Error(`Incomplete visual, source-license or property-type review for ${photo.id}.`);
    if (photo.provider === 'Openverse' && !licenses.has(photo.licenseCode))
      throw new Error('Disallowed Openverse license.');
    return {
      ...photo,
      caption: decision.caption,
      types: decision.types,
      cover: decision.cover === true,
      licenseCheckedAtSource: true,
      visualReview: decision.visualReview,
    };
  });
}

async function accept(path) {
  const review = await loadJson(resolve(path));
  const accepted = reviewedPhotos(await loadJson(resolve(cache, 'candidates.json')), review);
  if (accepted.length < 75 || accepted.length > 90)
    throw new Error('Select approximately 80 photos (75–90) for the catalogue.');
  for (const type of ['apartment', 'house', 'villa', 'guesthouse', 'cabin', 'eco_lodge']) {
    const matching = accepted.filter(({ types }) => types.includes(type));
    if (matching.length < 6 || !matching.some(({ cover }) => cover))
      throw new Error(`Select at least six matching ${type} photos and a reviewed cover.`);
  }
  await mkdir(assets, { recursive: true });
  let bytes = 0;
  for (const photo of accepted) {
    await copyFile(resolve(cache, photo.file), resolve(assets, photo.file));
    bytes += (await stat(resolve(assets, photo.file))).size;
  }
  await writeFile(resolve(assets, 'manifest.json'), `${JSON.stringify(accepted, null, 2)}\n`);
  await writeFile(resolve(assets, 'review.json'), `${JSON.stringify(review, null, 2)}\n`);
  const credits = [
    '# Property photography credits',
    '',
    'These photographs illustrate fictional demo listings; they do not depict the advertised addresses. Each image was visually reviewed and its source license checked. Masters were resized to at most 1600 px wide, metadata stripped and converted to WebP at quality 75.',
    '',
  ];
  for (const photo of accepted)
    credits.push(
      `## ${photo.file}`,
      '',
      `“${photo.title}” — ${photo.author}. Provider: ${photo.provider} (${photo.source}). [Original source](${photo.sourceUrl}). [${photo.license}](${photo.licenseUrl}). Changes: resized and converted to WebP; metadata removed.`,
      '',
    );
  await writeFile(resolve('CREDITS.md'), `${credits.join('\n')}\n`);
  console.log(
    `Accepted ${accepted.length} masters: ${(bytes / 1024 / 1024).toFixed(2)} MiB. Review CREDITS.md and git diff before committing.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [mode, value] = process.argv.slice(2);
    if (mode === '--accept' && value) await accept(value);
    else if (!mode || (mode === '--query' && value)) await discover(value);
    else
      throw new Error(
        'Usage: npm run photos:fetch [-- --query "apartment interior" | --accept review.json]',
      );
  } catch (error) {
    // Fetch errors may contain authenticated URLs in their causes; never print those objects.
    console.error(
      error instanceof TypeError || error.name === 'TimeoutError'
        ? 'Photo acquisition failed. Check network/provider access before retrying; cached candidates are retained.'
        : error.message,
    );
    process.exitCode = 1;
  }
}
