// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import cloudflare from '@astrojs/cloudflare';

// Public pages are built ahead of time into static HTML (see Documentation/Website_Build_Plan_2026-10-31.md).
// Set `site` to the real domain when it is connected.
export default defineConfig({
  output: 'static',
  // The Cloudflare adapter lets a few pages run on demand: the business cards under /cards/<name>.
  // Every other page stays static (prerendered).
  adapter: cloudflare(),
  // The site doesn't use sessions, so skip the KV namespace the adapter would otherwise add.
  session: false,
  integrations: [svelte()],
});
