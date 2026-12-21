import * as T from "three";

// BC1 encode the generated greyscale grime map. Uncompressed CanvasTexture
// remains the fallback on devices without the S3TC extension.
export function compressWear(renderer, scene, grain) {
  if (!renderer.extensions.has("WEBGL_compressed_texture_s3tc")) return;
  const mipmaps = [];
  const src = grain.image;
  const c = document.createElement("canvas");
  const rgb565 = (v) => ((v >> 3) << 11) | ((v >> 2) << 5) | (v >> 3);
  for (let side = src.width; side >= 1; side >>= 1) {
    c.width = c.height = side;
    const ctx = c.getContext("2d");
    ctx.drawImage(src, 0, 0, side, side);
    const rgba = ctx.getImageData(0, 0, side, side).data;
    const data = new Uint8Array(Math.ceil(side / 4) ** 2 * 8),
      out = new DataView(data.buffer);
    let offset = 0;
    for (let y = 0; y < side; y += 4)
      for (let x = 0; x < side; x += 4) {
        const block = [];
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++)
            block.push(
              rgba[
                4 *
                  (Math.min(y + j, side - 1) * side +
                    Math.min(x + i, side - 1)) +
                  1
              ],
            );
        const lo = Math.min(...block),
          hi = Math.max(...block);
        const indexes = [1, 3, 2, 0];
        let bits = 0;
        for (let i = 0; i < 16; i++)
          bits |=
            indexes[Math.round(((block[i] - lo) * 3) / (hi - lo || 1))] <<
            (2 * i);
        out.setUint16(offset, rgb565(hi), true);
        out.setUint16(offset + 2, rgb565(lo), true);
        out.setUint32(offset + 4, rgb565(hi) === rgb565(lo) ? 0 : bits, true);
        offset += 8;
      }
    mipmaps.push({ data, width: side, height: side });
  }
  const map = new T.CompressedTexture(
    mipmaps,
    src.width,
    src.height,
    T.RGB_S3TC_DXT1_Format,
  );
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  scene.traverse((o) => {
    if (o.material?.roughnessMap === grain) o.material.roughnessMap = map;
    if (o.material?.bumpMap === grain) o.material.bumpMap = map;
  });
}
