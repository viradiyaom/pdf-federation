import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';

import { Compress } from './compress';
import { compressPdf } from './compress-pdf';

/** A PDF holding one fake 5 kB "JPEG" in the given colour space. */
async function pdfWithImage(colorSpace: string) {
  const doc = await PDFDocument.create();
  doc.addPage();
  const dict = doc.context.obj({
    Type: 'XObject',
    Subtype: 'Image',
    Filter: 'DCTDecode',
    ColorSpace: colorSpace,
    Width: 100,
    Height: 100,
  });
  const noise = new Uint8Array(5000).map((_, i) => (i * 31) % 251);
  doc.context.register(PDFRawStream.of(dict, noise));
  return (await doc.save()).slice().buffer;
}

const shrink = async () => ({ bytes: new Uint8Array(10), width: 50, height: 50 });

describe('compressPdf', () => {
  it('replaces JPEG images with the smaller version', async () => {
    const input = await pdfWithImage('DeviceRGB');
    const output = await compressPdf(input, 'extreme', shrink);
    expect(output.length).toBeLessThan(input.byteLength - 4000);

    const objects = (await PDFDocument.load(output)).context.enumerateIndirectObjects();
    const image = objects
      .map(([, object]) => object)
      .find((o): o is PDFRawStream => o instanceof PDFRawStream && o.contents.length === 10)!;
    expect((image.dict.get(PDFName.of('Width')) as PDFNumber).asNumber()).toBe(50);
  });

  it('leaves CMYK images alone', async () => {
    const reencode = vi.fn(shrink);
    await compressPdf(await pdfWithImage('DeviceCMYK'), 'extreme', reencode);
    expect(reencode).not.toHaveBeenCalled();
  });
});

describe('Compress', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(TestBed.createComponent(Compress).componentInstance).toBeTruthy();
  });
});
