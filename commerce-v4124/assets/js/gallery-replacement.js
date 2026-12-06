/* Prepare synthetic gallery revisions without mutating the current product. */
(function (root) {
  'use strict';
  async function prepare(images, target, replacement, cover, encode) {
    const index = images.indexOf(target);
    if (index < 0 || !replacement) throw Error('stale_gallery');
    const nextImages = images.map((image, i) => i === index ? replacement : image);
    const encoded = await Promise.all(nextImages.map(encode));
    if (new Set(encoded).size !== encoded.length) throw Error('duplicate_gallery_image');
    return { images: nextImages, encoded, cover: cover === target ? replacement : cover,
      coverIndex: nextImages.indexOf(cover === target ? replacement : cover) };
  }
  const api = Object.freeze({ prepare });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EchoesGalleryReplacement = api;
})(globalThis);
