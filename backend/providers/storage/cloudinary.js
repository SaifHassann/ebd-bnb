import { v2 as cloudinary } from 'cloudinary';
export function createCloudinaryStorage(url) {
  const config = new URL(url);
  const options = {
    cloud_name: config.hostname,
    api_key: decodeURIComponent(config.username),
    api_secret: decodeURIComponent(config.password),
    secure: true,
  };
  const upload = (data, public_id) =>
    new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { ...options, public_id, resource_type: 'image', overwrite: false },
          (error, result) => (error ? reject(error) : resolve(result)),
        )
        .end(data);
    });
  return {
    async save(key, variants, { cleanupOnError = true } = {}) {
      const widths = {};
      const saved = [];
      try {
        for (const variant of variants) {
          const id = `ebd/${key}/${variant.width}`;
          const result = await upload(variant.data, id);
          saved.push(id);
          widths[variant.width] = result.secure_url;
        }
        return { url: widths[Math.max(...variants.map((v) => v.width))], widths, publicId: key };
      } catch (error) {
        if (cleanupOnError)
          await Promise.allSettled(saved.map((id) => cloudinary.uploader.destroy(id, options)));
        throw error;
      }
    },
    async remove(key, widths = {}) {
      await Promise.all(
        Object.keys(widths).map((width) =>
          cloudinary.uploader.destroy(`ebd/${key}/${width}`, { ...options, invalidate: true }),
        ),
      );
    },
  };
}
