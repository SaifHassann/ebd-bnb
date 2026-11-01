import assert from 'node:assert/strict';
import sharp from 'sharp';
const { data, info } = await sharp({
  create: { width: 16, height: 12, channels: 3, background: '#0e7c7b' },
})
  .webp()
  .toBuffer({ resolveWithObject: true });
assert.equal(info.format, 'webp');
assert.equal((await sharp(data).metadata()).width, 16);
console.log(
  `Native sharp PASS: ${process.platform}/${process.arch}; sharp ${sharp.versions.sharp}; libvips ${sharp.versions.vips}`,
);
