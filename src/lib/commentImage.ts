import { LIMITS } from '../core/commentsRules';

export const COMMENT_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 1280;
const QUALITY_STEPS = [0.82, 0.68, 0.55, 0.42, 0.3];

export interface PreparedCommentImage {
  blob: Blob;
  mime: string;
  width: number;
  height: number;
  previewUrl: string;
  originalName: string;
}

let webpSupport: Promise<boolean> | null = null;

function detectWebpSupport(): Promise<boolean> {
  if (!webpSupport) {
    webpSupport = new Promise((resolve) => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        canvas.toBlob((blob) => resolve(Boolean(blob && blob.type === 'image/webp')), 'image/webp', 0.8);
      } catch {
        resolve(false);
      }
    });
  }
  return webpSupport;
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function writeU32LE(bytes: Uint8Array, offset: number, value: number): void {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >>> 8) & 0xff;
  bytes[offset + 2] = (value >>> 16) & 0xff;
  bytes[offset + 3] = (value >>> 24) & 0xff;
}

function writeFourCC(bytes: Uint8Array, offset: number, text: string): void {
  for (let index = 0; index < 4; index += 1) bytes[offset + index] = text.charCodeAt(index);
}

// Chrome 的 canvas.toBlob('image/webp') 会附带 ICCP 色彩段，而服务端图片校验禁止 ICCP/EXIF/XMP 元数据。
function stripWebpMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 12) return bytes;
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'RIFF') return bytes;
  if (String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) !== 'WEBP') return bytes;
  const chunks: Array<{ type: string; data: Uint8Array }> = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = readU32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > bytes.length) return bytes;
    if (type !== 'ICCP' && type !== 'EXIF' && type !== 'XMP ') {
      let data = bytes.subarray(dataStart, dataEnd);
      if (type === 'VP8X' && data.length >= 10) {
        const copy = new Uint8Array(data);
        copy[0] &= ~(0x20 | 0x08 | 0x04);
        data = copy;
      }
      chunks.push({ type, data });
    }
    offset = dataEnd + (size % 2);
  }
  if (offset !== bytes.length) return bytes;
  let total = 12;
  for (const chunk of chunks) total += 8 + chunk.data.length + (chunk.data.length % 2);
  const output = new Uint8Array(total);
  writeFourCC(output, 0, 'RIFF');
  writeU32LE(output, 4, total - 8);
  writeFourCC(output, 8, 'WEBP');
  let cursor = 12;
  for (const chunk of chunks) {
    writeFourCC(output, cursor, chunk.type);
    writeU32LE(output, cursor + 4, chunk.data.length);
    output.set(chunk.data, cursor + 8);
    cursor += 8 + chunk.data.length + (chunk.data.length % 2);
  }
  return output;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

export async function prepareCommentImage(file: File): Promise<PreparedCommentImage> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('仅支持 PNG / JPEG / WebP 图片');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('原始图片超过 15MB，请先裁剪或压缩');
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('无法读取该图片，文件可能已损坏');
  }
  try {
    if (bitmap.width < LIMITS.imageMinSide || bitmap.height < LIMITS.imageMinSide) {
      throw new Error(`图片尺寸过小（至少 ${LIMITS.imageMinSide}×${LIMITS.imageMinSide}）`);
    }
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    if (width < LIMITS.imageMinSide || height < LIMITS.imageMinSide) {
      throw new Error('图片长宽比过于极端，请裁剪后再上传');
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('当前浏览器无法处理图片，请更换浏览器后重试');
    const useWebp = await detectWebpSupport();
    if (!useWebp) {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, 0, 0, width, height);
    const targetMime = useWebp ? 'image/webp' : 'image/jpeg';
    let blob: Blob | null = null;
    for (const quality of QUALITY_STEPS) {
      const candidate = await canvasToBlob(canvas, targetMime, quality);
      if (candidate && candidate.type === targetMime) {
        blob = candidate;
        if (candidate.size <= LIMITS.imageBytes) break;
      }
    }
    if (!blob) throw new Error('图片编码失败，请更换图片后重试');
    if (blob.size > LIMITS.imageBytes) {
      throw new Error('压缩后仍超过 1MB，请裁剪图片后重试');
    }
    let outputBlob = blob;
    if (targetMime === 'image/webp') {
      const stripped = stripWebpMetadata(new Uint8Array(await blob.arrayBuffer()));
      const buffer = stripped.buffer.slice(stripped.byteOffset, stripped.byteOffset + stripped.byteLength) as ArrayBuffer;
      outputBlob = new Blob([buffer], { type: 'image/webp' });
    }
    return {
      blob: outputBlob,
      mime: targetMime,
      width,
      height,
      previewUrl: URL.createObjectURL(outputBlob),
      originalName: file.name,
    };
  } finally {
    if (typeof bitmap.close === 'function') bitmap.close();
  }
}
