import { it, expect, vi } from 'vitest';
import { v2 as cloudinary } from 'cloudinary';
import { createCloudinaryStorage } from '../../src/providers/storage/cloudinary.js';
import { createStorage } from '../../src/providers/storage/index.js';
it('Cloudinary persists the already-processed buffers at their actual widths and deletes the same keys', async () => {
  const uploads = [];
  const upload = vi
    .spyOn(cloudinary.uploader, 'upload_stream')
    .mockImplementation((options, callback) => ({
      end(data) {
        uploads.push({ options, data });
        callback(null, { secure_url: `https://res.cloudinary.com/test/${options.public_id}.webp` });
      },
    }));
  const destroy = vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
  try {
    const storage = createCloudinaryStorage('cloudinary://test-key:test-secret@test');
    const variants = [400, 800, 1600].map((width) => ({
      width,
      data: Buffer.from(`processed-${width}`),
    }));
    const result = await storage.save('upload-test', variants);
    expect(Object.keys(result.widths)).toEqual(['400', '800', '1600']);
    expect(uploads.map((u) => u.data)).toEqual(variants.map((v) => v.data));
    expect(
      uploads.every((u) => u.options.overwrite === false && u.options.resource_type === 'image'),
    ).toBe(true);
    await storage.remove('upload-test', result.widths);
    expect(destroy).toHaveBeenCalledTimes(3);
    expect(() => createStorage({ NODE_ENV: 'production' })).toThrow(
      'Photo uploads need Cloudinary',
    );
    expect(createStorage({ NODE_ENV: 'test' }).save).toBeTypeOf('function');
    expect(
      createStorage({ NODE_ENV: 'production', CLOUDINARY_URL: 'cloudinary://key:secret@test' })
        .save,
    ).toBeTypeOf('function');
  } finally {
    upload.mockRestore();
    destroy.mockRestore();
  }
});
it('a partial provider failure cleans up uploaded variants and never falls back to unprocessed originals', async () => {
  let count = 0;
  const upload = vi
    .spyOn(cloudinary.uploader, 'upload_stream')
    .mockImplementation((_options, callback) => ({
      end() {
        if (++count === 2) callback(new Error('provider offline'));
        else callback(null, { secure_url: 'https://res.cloudinary.com/test/first.webp' });
      },
    }));
  const destroy = vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
  try {
    await expect(
      createCloudinaryStorage('cloudinary://key:secret@test').save(
        'upload-failed',
        [400, 800].map((width) => ({ width, data: Buffer.from('processed') })),
      ),
    ).rejects.toThrow('provider offline');
    expect(destroy).toHaveBeenCalledWith(
      'ebd/upload-failed/400',
      expect.objectContaining({ cloud_name: 'test' }),
    );
  } finally {
    upload.mockRestore();
    destroy.mockRestore();
  }
});

it('preserves shared seed variants when a repeated Cloudinary upload partially fails', async () => {
  let count = 0;
  const upload = vi
    .spyOn(cloudinary.uploader, 'upload_stream')
    .mockImplementation((_options, callback) => ({
      end() {
        if (++count === 2) callback(new Error('provider offline'));
        else callback(null, { secure_url: 'https://res.cloudinary.com/test/shared.webp' });
      },
    }));
  const destroy = vi.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });
  try {
    await expect(
      createCloudinaryStorage('cloudinary://key:secret@test').save(
        'seed-v1-shared',
        [400, 800].map((width) => ({ width, data: Buffer.from('processed') })),
        { cleanupOnError: false },
      ),
    ).rejects.toThrow('provider offline');
    expect(destroy).not.toHaveBeenCalled();
  } finally {
    upload.mockRestore();
    destroy.mockRestore();
  }
});
