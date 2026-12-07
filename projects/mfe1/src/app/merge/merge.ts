import { Component, signal } from '@angular/core';
import { PDFDocument } from 'pdf-lib';
import { DoneScreen } from '../../../../shared/done-screen';
import { FileDrop } from '../../../../shared/file-drop';
import { FileSelect } from '../../../../shared/file-select';
import { loadPdfFiles, PdfFile, saveFile } from '../../../../shared/files';
import { UploadProgress } from '../../../../shared/upload-progress';

@Component({
  selector: 'app-merge',
  imports: [DoneScreen, FileDrop, FileSelect, UploadProgress],
  templateUrl: './merge.html',
})
export class Merge {
  readonly step = signal<'select' | 'upload' | 'arrange' | 'process' | 'done'>('select');
  readonly files = signal<PdfFile[]>([]);
  readonly progress = signal({ current: 0, total: 0, percent: 0 });
  private mergedPdfBytes: Uint8Array | null = null;
  private dragged: number | null = null;

  async addFiles(selected: File[]) {
    this.step.set('upload');
    const { loaded, failed } = await loadPdfFiles(selected, (current, total) =>
      this.progress.set({ current, total, percent: Math.round(((current - 1) / total) * 100) }),
    );
    this.files.update((files) => [...files, ...loaded]);
    this.progress.update((p) => ({ ...p, percent: 100 }));
    await new Promise((resolve) => setTimeout(resolve, 400)); // reading is local, let 100% show

    this.step.set(this.files().length ? 'arrange' : 'select');
    if (failed.length) alert(`Could not read: ${failed.join(', ')}`);
  }

  onInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const selected = Array.from(input.files ?? []);
    input.value = ''; // allow picking the same file again
    if (selected.length) this.addFiles(selected);
  }

  dragStart(index: number) {
    this.dragged = index;
  }

  drop(index: number) {
    if (this.dragged !== null) this.move(this.dragged, index);
    this.dragged = null;
  }

  move(from: number, to: number) {
    const files = [...this.files()];
    if (to < 0 || to >= files.length) return;
    files.splice(to, 0, ...files.splice(from, 1));
    this.files.set(files);
  }

  sortByName() {
    this.files.update((f) => [...f].sort((a, b) => a.name.localeCompare(b.name)));
  }

  remove(id: number) {
    this.files.update((f) => f.filter((file) => file.id !== id));
    if (!this.files().length) this.step.set('select');
  }

  async merge() {
    if (this.files().length < 2) return;
    this.step.set('process');
    try {
      const mergedPdf = await PDFDocument.create();
      for (const file of this.files()) {
        const pdfDoc = await PDFDocument.load(file.bytes);
        const pages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
        pages.forEach((page) => mergedPdf.addPage(page));
      }
      this.mergedPdfBytes = await mergedPdf.save();
      this.step.set('done');
    } catch (e) {
      console.error(e);
      alert('Error merging PDFs');
      this.step.set('arrange');
    }
  }

  download() {
    if (this.mergedPdfBytes) {
      saveFile({ name: 'merged.pdf', bytes: this.mergedPdfBytes, type: 'application/pdf' });
    }
  }

  back() {
    this.mergedPdfBytes = null;
    this.step.set('arrange');
  }

  reset() {
    this.mergedPdfBytes = null;
    this.files.set([]);
    this.step.set('select');
  }
}
