import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import ts from 'typescript';
import { campModules } from './modules.mjs';

// Both entry points run the authored chapter. The distribution contains only runtime files.
export function publishJietingCamp(build) {
  const out = resolve(build, 'jieting-camp');
  mkdirSync(out, { recursive: true });
  const source = name => new URL(name, import.meta.url);
  const mapHtml = readFileSync(source('camp-map/index.html'), 'utf8');
  let views;
  if (mapHtml.includes('./ridge-views.json')) {
    const manifest = JSON.parse(readFileSync(source('camp-map/ridge-views.json'), 'utf8'));
    if (manifest.stations?.length !== 16 || manifest.stations.some((s, i) =>
      s.id !== String(i + 1).padStart(2, '0') || !Array.isArray(s.eye) || s.eye.length !== 3 ||
      ![...s.eye, s.yaw, s.pitch].every(Number.isFinite)) ||
      manifest.stations[6].zone !== 'water' || manifest.stations[11].zone !== 'cook' || manifest.rise !== 150)
      throw Error('Invalid street-camp station manifest');
    views = new Set(manifest.stations.flatMap(s => s.secondView ? [s, s.secondView] : [s]).flatMap(s =>
      [s.image, ...Object.values(s.variants || {}), ...(s.twoRoundImage ? [s.twoRoundImage] : [])]));
    // Do not activate a build while Blender is still writing a panorama.
    for (const name of views) {
      if (typeof name !== 'string' || basename(name) !== name || !name.endsWith('.webp')) throw Error('Invalid camp panorama: ' + name);
      const bytes = readFileSync(source('camp-map/' + name));
      if (bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length)
        throw Error('Incomplete camp panorama: ' + name);
    }
  }
  for (const name of ['art', 'camp-map', 'style.css']) {
    cpSync(source(name), resolve(out, name), {
      recursive: true,
      filter: path => {
        if (path.endsWith('.working.webp')) return false;
        if (name !== 'camp-map' || !views) return true;
        const file = basename(path);
        if (file.endsWith('.webp')) return views.has(file);
        return !file.startsWith('walk-');
      }
    });
  }
  const html = readFileSync(source('index.html'), 'utf8').replace('./camp-entry.ts', './camp-entry.js');
  writeFileSync(resolve(out, 'index.html'), html);
  for (const name of campModules) {
    const js = ts.transpileModule(readFileSync(source(name + '.ts'), 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, rewriteRelativeImportExtensions: true }
    }).outputText;
    // Published camp modules sit one directory below the web root.
    writeFileSync(resolve(out, name + '.js'), js.replaceAll('../../GameStarter/web-demo/src/', '../GameStarter/web-demo/src/'));
  }
}
