import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { noscriptHtml } from './scripts/noscript';

/** GitHub Pages не даёт задать заголовки ответа, поэтому политика безопасности вшита в собранную страницу. */
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'",
      },
    },
  ],
};

const noscriptFallback: Plugin = {
  name: 'noscript-fallback',
  transformIndexHtml: () => [{ tag: 'noscript', injectTo: 'body', children: noscriptHtml() }],
};

export default defineConfig({
  // Относительные пути: сборка работает и в корне домена, и в подпапке GitHub Pages
  base: './',
  plugins: [react(), contentSecurityPolicy, noscriptFallback],
});
