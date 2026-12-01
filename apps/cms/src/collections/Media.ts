import { APIError, type CollectionConfig } from 'payload';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { isAdmin } from '../access/isAdmin';
import { authenticated } from '../access/authenticated';
import { publicMediaPath } from '../security/httpBoundary';
import { protectMedia } from '../hooks/protectMedia';

// Use one absolute directory for uploads, serving files, and content exports.
// Preserve the normal pnpm workspace location regardless of the process cwd.
const configuredDirectory = process.env.CMS_MEDIA_DIR;
if (configuredDirectory && !path.isAbsolute(configuredDirectory)) throw new Error('CMS_MEDIA_DIR must be an absolute path to the existing uploaded media directory.');
const dirname = path.dirname(fileURLToPath(import.meta.url));
export const localMediaDirectory = configuredDirectory || path.resolve(dirname, '../../media');

export const Media: CollectionConfig = {
  slug: 'media',
  disableDuplicate: true,
  admin: { description: 'Public website images. For a replacement, upload a new image, update content and publish the website before retiring the old image. In-place production replacement is disabled; alt text remains editable.' },
  access: { read: () => true, create: isAdmin, update: isAdmin, delete: isAdmin },
  hooks: {
    beforeDelete: [protectMedia],
    beforeOperation: [async ({ req, operation, args }) => {
      if ((operation !== 'create' && operation !== 'update') || !req.file) return args;
      // This hook precedes image processing (and Payload's access check).
      // Never run native image parsers for an unauthenticated HTTP upload.
      if (!authenticated({ req }) && !('overrideAccess' in args && args.overrideAccess === true)) throw new APIError('Not authorized.', 403);
      if (operation === 'update' && process.env.NODE_ENV === 'production') throw new APIError('Upload a new Media item and select it in your content. Replacing this file in place could break the already-published website.', 409);
      const { data, name, mimetype } = req.file;
      if (!Buffer.isBuffer(data) || !data.length || data.length > 10 * 1024 * 1024) throw new APIError('Upload an image no larger than 10 MiB.', 400);
      if (!publicMediaPath(`/api/media/file/${name}`)) throw new APIError('Use a JPEG, PNG or WebP filename of at most 240 characters, containing only letters, numbers, spaces, parentheses, dots, underscores or hyphens, without a leading dot.', 400);
      const extension = path.extname(name).toLowerCase();
      // Inspect bytes BEFORE calling Sharp. Neither a filename nor a supplied
      // MIME type may route SVG/AVIF or other formats into a native decoder.
      const kind = data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png'
        : data.length >= 3 && data[0] === 255 && data[1] === 216 && data[2] === 255 ? 'jpeg'
        : data.length >= 16 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : undefined;
      if (!kind || mimetype !== `image/${kind}` || !(kind === 'jpeg' ? ['.jpg', '.jpeg'] : [`.${kind}`]).includes(extension)) throw new APIError('Upload a genuine JPEG, PNG or WebP image with its matching filename extension.', 400);
      try {
        const metadata = await sharp(data, { limitInputPixels: 16_000_000, failOn: 'warning' }).metadata();
        if (metadata.format !== kind || !metadata.width || !metadata.height || metadata.width * metadata.height > 16_000_000 || (metadata.pages || 1) !== 1) throw new Error('Image dimensions or animation exceed the upload policy.');
      } catch {
        throw new APIError('Upload a valid, non-animated image of at most 16 megapixels.', 400);
      }
      return args;
    }],
  },
  upload: {
    staticDir: localMediaDirectory,
    mimeTypes: ['image/webp', 'image/png', 'image/jpeg'],
    pasteURL: false,
    crop: false,
    focalPoint: false,
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Content-Security-Policy', "default-src 'none'; sandbox; base-uri 'none'; frame-ancestors 'none'");
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('X-Frame-Options', 'DENY');
      return headers;
    },
  },
  fields: [
    { name: 'alt', type: 'text', required: true, admin: { description: 'Describe what the image shows; leave decorative images in code.' } },
    // Keep the existing optional numeric columns even when the focal selector
    // is disabled. This UI restriction must not drop historical upload data.
    { name: 'focalX', type: 'number', admin: { hidden: true, readOnly: true } },
    { name: 'focalY', type: 'number', admin: { hidden: true, readOnly: true } },
  ],
};
