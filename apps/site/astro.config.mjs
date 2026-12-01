import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { indexablePath, siteOrigin } from './src/lib/siteOrigin.mjs';

export default defineConfig({
  site: siteOrigin(process.env.PUBLIC_SITE_URL),
  output: 'static',
  // Preserve the pre-v7 whitespace behavior between inline elements.
  compressHTML: true,
  devToolbar: { enabled: false },
  // All site images are already-authored public files or CMS raster uploads.
  // Do not invoke a second native image decoder in the static build process.
  image: { service: passthroughImageService() },
  trailingSlash: 'never',
  // Publish canonical pages only. Do not stamp all entries with the build date:
  // rebuilding code is not evidence that editorial content changed.
  integrations: [sitemap({ filter: indexablePath })],
});
