import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import JSZip from 'jszip';

import { buildDocx, toLines } from './docx';
import { PdfToWord } from './pdf-to-word';

const item = (str: string, x: number, y: number) => ({
  str,
  x,
  y,
  width: str.length * 5,
  size: 10,
});

describe('docx', () => {
  it('groups items into lines', () => {
    const lines = toLines([item('Hello', 0, 100), item('world', 40, 100), item('Next', 0, 80)]);
    expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next']);
  });

  it('writes escaped text with a page break between pages', async () => {
    const bytes = await buildDocx([
      [{ text: 'a < b & c\u0001', size: 12 }],
      [{ text: '2', size: 12 }],
    ]);
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string');
    expect(xml).toContain('a &lt; b &amp; c</w:t>');
    expect(xml).toContain('w:type="page"');
  });
});

describe('PdfToWord', () => {
  it('should create', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(TestBed.createComponent(PdfToWord).componentInstance).toBeTruthy();
  });
});
