import { PDFArray, PDFDocument, PDFName, PDFRawStream, PDFStream, PDFNumber } from 'pdf-lib';

export const LEVELS = {
  extreme: {
    label: 'Extreme compression',
    hint: 'Less quality, high compression',
    scale: 0.5,
    quality: 0.4,
  },
  recommended: {
    label: 'Recommended compression',
    hint: 'Good quality, good compression',
    scale: 0.75,
    quality: 0.65,
  },
  less: {
    label: 'Less compression',
    hint: 'High quality, less compression',
    scale: 1,
    quality: 0.85,
  },
} as const;

export type Level = keyof typeof LEVELS;

export interface Jpeg {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export type Reencode = (bytes: Uint8Array, level: Level) => Promise<Jpeg | null>;

export const reencodeJpeg: Reencode = async (bytes, level) => {
  const { scale, quality } = LEVELS[level];
  try {
    // PDF viewers ignore EXIF rotation, so the re-encoded image must ignore it too
    const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/jpeg' }), {
      imageOrientation: 'none',
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob) return null;
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width: canvas.width,
      height: canvas.height,
    };
  } catch (e) {
    console.warn('Image left unchanged', e);
    return null;
  }
};

const name = (value: string) => PDFName.of(value);

/** Plain RGB or grey JPEGs. Anything else (CMYK, masks, custom decode) is left alone. */
function isSafeJpeg(stream: PDFRawStream) {
  const { dict } = stream;
  if (dict.get(name('Subtype')) !== name('Image')) return false;
  if (dict.get(name('Filter')) !== name('DCTDecode')) return false;
  if (['Decode', 'Mask', 'ImageMask'].some((key) => dict.has(name(key)))) return false;
  const colors = dict.lookup(name('ColorSpace'));
  if (colors === name('DeviceRGB') || colors === name('DeviceGray')) return true;
  if (!(colors instanceof PDFArray) || colors.get(0) !== name('ICCBased')) return false;
  const profile = colors.lookup(1);
  const channels = profile instanceof PDFStream ? profile.dict.lookup(name('N')) : null;
  return channels instanceof PDFNumber && [1, 3].includes(channels.asNumber());
}

/**
 * Shrinks a PDF by re-encoding its JPEG images; text stays selectable.
 * Returns the input unchanged if the result would not be smaller.
 */
export async function compressPdf(
  input: ArrayBuffer,
  level: Level,
  reencode: Reencode = reencodeJpeg,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(input);
  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || !isSafeJpeg(object)) continue;
    const jpeg = await reencode(object.contents, level);
    if (!jpeg || jpeg.bytes.length >= object.contents.length) continue;
    object.dict.set(name('Width'), PDFNumber.of(jpeg.width));
    object.dict.set(name('Height'), PDFNumber.of(jpeg.height));
    object.dict.set(name('ColorSpace'), name('DeviceRGB')); // canvas always writes RGB
    object.dict.set(name('BitsPerComponent'), PDFNumber.of(8));
    pdf.context.assign(ref, PDFRawStream.of(object.dict, jpeg.bytes));
  }
  const output = await pdf.save({ useObjectStreams: true });
  return output.length < input.byteLength ? output : new Uint8Array(input);
}
