import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

const LICENSE_BANNER = `/*!
 * DustPort — Dust Port Adapter Generator (MIT License)
 * Bundled third-party libraries (all MIT License — see THIRD-PARTY-NOTICES.md):
 *   - Three.js r128 — Copyright 2010-2021 Three.js Authors
 *   - @jscad/modeling — Copyright (c) 2017-2024 JSCAD Organization
 *   - @jscad/stl-serializer — Copyright (c) 2017-2024 JSCAD Organization
 */`;

export async function buildSingleFile() {
  const result = await build({
    entryPoints: [join(__dirname, 'src/app.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
    legalComments: 'none',
    banner: { js: LICENSE_BANNER },
  });

  const jsBundle = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const template = readFileSync(join(__dirname, 'src/template.html'), 'utf8');
  const styles = readFileSync(join(__dirname, 'src/styles.css'), 'utf8');

  const html = template
    .replace('/* __STYLES__ */', () => styles.trimEnd())
    .replace('/* __BUNDLE__ */', () => jsBundle.trimEnd());

  const outPath = join(__dirname, 'index.html');
  writeFileSync(outPath, html, 'utf8');
  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`Built ${outPath} (${kb} KB)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await buildSingleFile();
}
