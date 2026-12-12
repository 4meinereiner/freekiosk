const { readFileSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');

// Metro 0.83 expects the v1 callable export and passes paths or buffers.
// The patched image-size v2 reader takes byte buffers and exposes a named API.
const assets = path.join(path.dirname(require.resolve('metro/package.json')), 'src', 'Assets.js');
const { imageSize } = createRequire(assets)('image-size');
if (typeof imageSize !== 'function') {
  throw new Error('Metro requires the patched image-size v2 reader');
}

module.exports = function getImageSize(input) {
  return imageSize(typeof input === 'string' ? readFileSync(input) : input);
};

if (require.main === module) {
  const contents = readFileSync(assets, 'utf8');
  const relativeAdapter = path.relative(path.dirname(assets), __filename).split(path.sep).join('/');
  const replacement = `require(${JSON.stringify(relativeAdapter)})`;
  const original = /require\((['"])image-size\1\)/g;
  const matches = [...contents.matchAll(original)];
  if (matches.length === 1 && !contents.includes(replacement)) {
    writeFileSync(assets, contents.replace(original, replacement), 'utf8');
  } else if (matches.length !== 0 || !contents.includes(replacement)) {
    throw new Error('Metro Assets.js changed. Recheck the image-size adapter before building.');
  }
}
