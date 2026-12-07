import { Component, signal } from '@angular/core';
import { DoneScreen } from '../../../../shared/done-screen';
import { FileSelect } from '../../../../shared/file-select';
import { bundle, loadPdfFiles, Output, PdfFile, saveFile } from '../../../../shared/files';
import { extractText } from '../../../../shared/pdf';
import { ToolLayout } from '../../../../shared/tool-layout';
import { UploadProgress } from '../../../../shared/upload-progress';
import { buildDocx, toLines } from './docx';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

@Component({
  selector: 'app-pdf-to-word',
  imports: [DoneScreen, FileSelect, ToolLayout, UploadProgress],
  templateUrl: './pdf-to-word.html',
})
export class PdfToWord {
  readonly step = signal<'select' | 'upload' | 'options' | 'process' | 'done'>('select');
  readonly progress = signal({ current: 0, total: 0, percent: 0 });
  readonly files = signal<PdfFile[]>([]);

  private result: Output | null = null;

  async addFiles(selected: File[]) {
    this.step.set('upload');
    const { loaded, failed } = await loadPdfFiles(selected, (current, total) =>
      this.progress.set({ current, total, percent: Math.round(((current - 1) / total) * 100) }),
    );
    this.files.update((files) => [...files, ...loaded]);
    this.step.set(this.files().length ? 'options' : 'select');
    if (failed.length) alert(`Could not read: ${failed.join(', ')}`);
  }

  remove(id: number) {
    this.files.update((files) => files.filter((file) => file.id !== id));
    if (!this.files().length) this.step.set('select');
  }

  async convert() {
    this.step.set('process');
    try {
      const outputs: Output[] = [];
      const scanned: string[] = [];
      for (const file of this.files()) {
        const pages = (await extractText(file.bytes)).map(toLines);
        if (!pages.some((lines) => lines.length)) {
          scanned.push(file.name);
          continue;
        }
        outputs.push({
          name: file.name.replace(/(\.pdf)?$/i, '.docx'),
          bytes: await buildDocx(pages),
          type: DOCX,
        });
      }
      if (scanned.length) {
        alert(`No selectable text found (scanned PDFs need OCR): ${scanned.join(', ')}`);
      }
      if (!outputs.length) {
        this.step.set('options');
        return;
      }
      this.result = await bundle(outputs, 'word_files.zip');
      this.step.set('done');
    } catch (e) {
      console.error(e);
      alert('Error converting PDF');
      this.step.set('options');
    }
  }

  download() {
    if (this.result) saveFile(this.result);
  }

  back() {
    this.result = null;
    this.step.set('options');
  }

  reset() {
    this.result = null;
    this.files.set([]);
    this.step.set('select');
  }
}
