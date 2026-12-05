/** Build the actual portable page in a disposable directory; no browser is implied. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
const root = new URL('../', import.meta.url);

test('the real standalone build closes its script/style graph and hashes the exact inline bytes', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'matumbo-social-build-'));
  try {
    for (const file of ['scripts/build-social-standalone.mjs', 'social.html', 'src/social/model.mjs', 'src/social/world.mjs', 'src/social/ui.mjs', 'src/social/social.css']) {
      const destination = path.join(dir, file);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(new URL(file, root), destination);
    }
    const build = () => execFileSync(process.execPath, [path.join(dir, 'scripts/build-social-standalone.mjs')], { encoding: 'utf8' });
    build();
    const output = path.join(dir, 'dist/maTumbo_Social_Mirror.html');
    const html = await readFile(output, 'utf8');
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
    const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)];
    assert.equal(scripts.length, 1); assert.equal(styles.length, 1);
    assert.match(scripts[0][1], /type="module"/); assert.doesNotMatch(scripts[0][1], /\bsrc=/);
    const js = scripts[0][2], css = styles[0][1];
    const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    const hash = text => createHash('sha256').update(text).digest('base64');
    assert.ok(csp.includes(`script-src 'sha256-${hash(js)}'`));
    assert.ok(csp.includes(`style-src 'sha256-${hash(css)}'`));
    assert.match(csp, /connect-src 'none'/); assert.match(csp, /frame-src https:\/\/www\.youtube\.com;/);
    assert.doesNotMatch(js, /^\s*(?:import|export)\b/m);
    assert.doesNotThrow(() => new vm.Script('"use strict";\n' + js));
    assert.doesNotMatch(html, /<link\b[^>]*rel="stylesheet"/);
    assert.doesNotMatch(html, /(?:src|href)="\.\/src\//);
    assert.doesNotMatch(html, /<iframe\b/); // Provider media remains a later explicit action.
    const source = await readFile(new URL('social.html', root), 'utf8');
    const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    assert.deepEqual([...markup.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]), [...source.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
    build(); assert.equal(await readFile(output, 'utf8'), html);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
