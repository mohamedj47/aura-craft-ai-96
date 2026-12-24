import assert from "node:assert/strict";
import sharp from "sharp";
import { harmonizeBodySkinToneToFace } from "../src/server/dual-compositor";

const width = 200;
const height = 300;
const faceTone = { r: 196, g: 135, b: 105 };
const bodyTone = { r: 130, g: 85, b: 65 };
const background = { r: 42, g: 46, b: 52 };

function paintRect(
  data: Buffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: { r: number; g: number; b: number },
) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const offset = (y * width + x) * 3;
      data[offset] = color.r;
      data[offset + 1] = color.g;
      data[offset + 2] = color.b;
    }
  }
}

async function makePng(
  w: number,
  h: number,
  color: { r: number; g: number; b: number },
) {
  return sharp({
    create: {
      width: w,
      height: h,
      channels: 3,
      background: color,
    },
  })
    .png()
    .toBuffer();
}

async function readPixel(image: Buffer, x: number, y: number) {
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const offset = (y * info.width + x) * info.channels;
  return [data[offset], data[offset + 1], data[offset + 2]];
}

function distance(a: number[], b: number[]) {
  return Math.sqrt(
    (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
  );
}

async function run() {
  const faceReference = await makePng(100, 100, faceTone);

  const targetRaw = Buffer.alloc(width * height * 3);
  for (let i = 0; i < targetRaw.length; i += 3) {
    targetRaw[i] = background.r;
    targetRaw[i + 1] = background.g;
    targetRaw[i + 2] = background.b;
  }
  // Simulated swapped face and visible body skin; clothing/background remain non-skin.
  paintRect(targetRaw, 80, 20, 120, 70, faceTone);
  paintRect(targetRaw, 20, 100, 180, 280, bodyTone);
  const targetImage = await sharp(targetRaw, {
    raw: { width, height, channels: 3 },
  })
    .png()
    .toBuffer();

  const beforeFace = await readPixel(targetImage, 100, 45);
  const beforeBody = await readPixel(targetImage, 100, 180);

  const result = await harmonizeBodySkinToneToFace({
    targetImgBuf: targetImage,
    faceRefBuf: faceReference,
    personBox: { xmin: 0.1, ymin: 0.05, xmax: 0.9, ymax: 0.95 },
    faceBox: { xmin: 0.4, ymin: 0.05, xmax: 0.6, ymax: 0.25 },
    faceBoxSource: "gemini-vision",
    strength: 1,
  });

  const afterFace = await readPixel(result.buffer, 100, 45);
  const afterBody = await readPixel(result.buffer, 100, 180);

  assert.ok(result.adjustedPixelCount > 0, "body skin pixels should be adjusted");
  assert.deepStrictEqual(
    afterFace,
    beforeFace,
    "the transferred face must remain pixel-identical",
  );
  assert.ok(
    distance(afterBody, [faceTone.r, faceTone.g, faceTone.b]) <
      distance(beforeBody, [faceTone.r, faceTone.g, faceTone.b]) * 0.4,
    "body skin must move substantially toward the reference face tone",
  );

  console.log(
    "[PASS] Body skin moves toward the reference face tone while the face remains unchanged.",
  );
}

run().catch((error) => {
  console.error("[FAIL] Face skin-tone harmonization regression:", error);
  process.exitCode = 1;
});
