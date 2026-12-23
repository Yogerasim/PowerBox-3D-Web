import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const root = 'dist/assets/models';
const manifest = JSON.parse(await readFile(`${root}/collections-manifest.json`, 'utf8'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

test('published scene excludes interior downloads and keeps exterior cables and all lights', async () => {
  const collections = await readdir(`${root}/collections`);
  for (const slug of ['chip', 'wagos', 'wire']) {
    assert.ok(!collections.includes(`${slug}.glb`));
    assert.ok(!manifest.collections.some(entry => entry.slug === slug));
  }
  const wires = await io.read(`${root}/collections/wire-2.glb`);
  assert.equal(wires.getRoot().listNodes().filter(node => node.getMesh()).length, 10);
  assert.equal(manifest.instances.filter(entry => entry.group === 'Led_Lights').length, 8);
  const details = await io.read(`${root}/collections/details-box.glb`);
  assert.ok(!details.getRoot().listNodes().some(node => node.getName() === 'Block'));
  assert.ok(details.getRoot().listNodes().some(node => node.getName() === 'C14 Combo Socket (AC-14-F16) v1'));
});

test('published manifest matches actual files and saves at least one third of model bytes', async () => {
  let bytes = 0;
  for (const [directory, entries] of [['collections', manifest.collections], ['prototypes', manifest.prototypes]]) {
    for (const entry of entries.filter(entry => entry.file)) {
      const fileBytes = (await stat(`${root}/${directory}/${entry.file}`)).size;
      assert.equal(entry.fileSizeBytes, fileBytes);
      bytes += fileBytes;
    }
  }
  assert.equal(manifest.summary.totalGlbBytes, bytes);
  const report = JSON.parse(await readFile(`${root}/optimization-report.json`, 'utf8'));
  assert.ok(report.reductionPercent > 33);
  assert.ok(report.losslessTexturesVerified >= 7);
});

test('both public links load the full scene and the opening shot is the hero', async () => {
  for (const page of ['index.html', 'viewer.html']) {
    const html = await readFile(`dist/${page}`, 'utf8');
    assert.match(html, /id="viewer-app"/);
    assert.match(html, /viewport-fit=cover/);
  }
  const config = JSON.parse(await readFile('dist/config/presentation-shots.json', 'utf8'));
  assert.equal(config.shots[0].id, 'hero');
  assert.equal(config.shots.length, 6);
  assert.equal(config.shots.filter(shot => shot.interactive).length, 1);
});
