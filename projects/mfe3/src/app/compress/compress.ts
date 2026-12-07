import { Component, computed, signal } from '@angular/core';
import { DoneScreen } from '../../../../shared/done-screen';
import { FileSelect } from '../../../../shared/file-select';
import { bundle, loadPdfFiles, Output, PdfFile, saveFile } from '../../../../shared/files';
import { ToolLayout } from '../../../../shared/tool-layout';
import { UploadProgress } from '../../../../shared/upload-progress';
import { compressPdf, Level, LEVELS } from './compress-pdf';

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(2)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;

@Component({
  selector: 'app-compress',
  imports: [DoneScreen, FileSelect, ToolLayout, UploadProgress],
  templateUrl: './compress.html',
})
export class Compress {
  readonly step = signal<'select' | 'upload' | 'options' | 'process' | 'done'>('select');
  readonly progress = signal({ current: 0, total: 0, percent: 0 });
  readonly files = signal<PdfFile[]>([]);
  readonly level = signal<Level>('recommended');
  readonly levels = Object.entries(LEVELS) as [Level, (typeof LEVELS)[Level]][];
  readonly sizes = signal({ before: 0, after: 0 });
  readonly saved = computed(() => {
    const { before, after } = this.sizes();
    return before ? Math.round((1 - after / before) * 100) : 0;
  });
  readonly formatSize = formatSize;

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

  async compress() {
    this.step.set('process');
    try {
      const outputs: Output[] = [];
      let before = 0;
      let after = 0;
      for (const file of this.files()) {
        const bytes = await compressPdf(file.bytes, this.level());
        before += file.bytes.byteLength;
        after += bytes.length;
        outputs.push({
          name: file.name.replace(/(\.pdf)?$/i, '_compressed.pdf'),
          bytes,
          type: 'application/pdf',
        });
      }
      this.result = await bundle(outputs, 'compressed.zip');
      this.sizes.set({ before, after });
      this.step.set('done');
    } catch (e) {
      console.error(e);
      alert('Error compressing PDF');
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
