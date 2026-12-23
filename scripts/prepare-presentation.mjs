import { readFile, writeFile, rm, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

// Work only on Vite's output. Original Blender exports remain available for editing.
const root = resolve('dist/assets/models');
const manifestPath = join(root, 'collections-manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const beforeBytes = manifest.summary.totalGlbBytes;
const interior = new Set(['chip', 'wagos', 'wire']);
const removed = manifest.collections.filter(entry => interior.has(entry.slug));
for (const entry of removed) {
  if (entry.file) await rm(join(root, 'collections', entry.file));
}
manifest.collections = manifest.collections.filter(entry => !interior.has(entry.slug));
const removedNames = new Set(removed.map(entry => entry.name));
manifest.instances = manifest.instances.filter(entry => !removedNames.has(entry.group));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const files = [
  ...manifest.collections.filter(entry => entry.file).map(entry => ['collections', entry]),
  ...manifest.prototypes.map(entry => ['prototypes', entry]),
];

let verifiedTextures = 0;
for (const [directory, entry] of files) {
  const path = join(root, directory, entry.file);
  const document = await io.read(path);
  if (entry.slug === 'details-box') {
    const block = document.getRoot().listNodes().find(node => node.getName() === 'Block');
    if (!block) throw new Error('Interior block was not found; review the new source export.');
    block.dispose();
    await document.transform(prune());
    entry.objects = entry.objects.filter(name => name !== 'Block');
    entry.objectCount = entry.objects.length;
  }

  const textures = document.getRoot().listTextures();
  if (textures.length || entry.slug === 'details-box') {
    const sourcePixels = new Map();
    const sourceImages = new Map();
    for (const texture of textures) {
      sourceImages.set(texture, { image: texture.getImage(), mime: texture.getMimeType() });
      sourcePixels.set(texture, await sharp(texture.getImage()).ensureAlpha().raw().toBuffer());
    }
    await document.transform(textureCompress({
      encoder: sharp, targetFormat: 'webp', lossless: true, effort: 70,
    }));
    for (const texture of textures) {
      const pixels = await sharp(texture.getImage()).ensureAlpha().raw().toBuffer();
      const source = sourceImages.get(texture);
      if (!pixels.equals(sourcePixels.get(texture)) || texture.getImage().byteLength >= source.image.byteLength) {
        // WebP may discard RGB underneath fully transparent pixels. Keep the
        // source image in that case, so every retained texture stays exact.
        texture.setImage(source.image).setMimeType(source.mime);
      }
      verifiedTextures += 1;
    }
    await io.write(path, document);
  }
  entry.fileSizeBytes = (await stat(path)).size;
}

manifest.summary.collectionCount = manifest.collections.length;
manifest.summary.instanceCount = manifest.instances.length;
manifest.summary.collectionGlbBytes = manifest.collections.reduce((sum, entry) => sum + entry.fileSizeBytes, 0);
manifest.summary.prototypeGlbBytes = manifest.prototypes.reduce((sum, entry) => sum + entry.fileSizeBytes, 0);
manifest.summary.totalGlbBytes = manifest.summary.collectionGlbBytes + manifest.summary.prototypeGlbBytes;
const report = {
  beforeBytes,
  afterBytes: manifest.summary.totalGlbBytes,
  reductionPercent: Number((100 * (1 - manifest.summary.totalGlbBytes / beforeBytes)).toFixed(1)),
  removedCollections: [...interior],
  removedNodes: ['Details_Box/Block'],
  preservedExternalCables: 'wire-2',
  losslessTexturesVerified: verifiedTextures,
};
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(join(root, 'optimization-report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.info('[PowerBox] Presentation assets:', report);
