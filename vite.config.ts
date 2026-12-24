import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Static hosts such as GitHub Pages cannot send headers, so the policy ships in the page.
 * It is added at build time only, because the development server injects inline styles.
 */
function contentSecurityPolicy(storeAddress: string): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self'",
    `connect-src ${storeAddress === '' ? "'none'" : new URL(storeAddress).origin}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig(({ mode }) => ({
  // Relative paths let the same build run on any host and in any subfolder.
  base: './',
  plugins: [contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_STORE_URL ?? '')],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/{unit,store}/**/*.test.ts'], testTimeout: 20_000 },
}));
