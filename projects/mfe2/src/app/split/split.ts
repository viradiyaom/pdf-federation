import { Component, computed, signal } from '@angular/core';
import { PDFDocument } from 'pdf-lib';
import { DoneScreen } from '../../../../shared/done-screen';
import { FileDrop } from '../../../../shared/file-drop';
import { FileSelect } from '../../../../shared/file-select';
import { bundle, Output, saveFile } from '../../../../shared/files';
import { renderThumbnails } from '../../../../shared/pdf';
import { UploadProgress } from '../../../../shared/upload-progress';

interface Range {
  from: number;
  to: number;
}

/** 1..count inclusive, starting at `from`. */
const pages = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const TABS = [
  {
    id: 'range',
    label: 'Range',
    icon: 'M3 4H1v24h2M37 4h2v24h-2M6 9h10v14H6zM24 9h10v14H24zM18 16h4',
  },
  {
    id: 'pages',
    label: 'Pages',
    icon: 'M4 9h10v14H4zM14 16h12M20 4v24M20 4h6M20 28h6M26 1h8v8h-8zM26 12h8v8h-8zM26 23h8v8h-8z',
  },
  { id: 'size', label: 'Size', icon: 'M6 10h11v16H6zM17 18h5V3h12v16H22M22 18v11h8v-7h-8' },
] as const;

@Component({
  selector: 'app-split',
  imports: [DoneScreen, FileDrop, FileSelect, UploadProgress],
  templateUrl: './split.html',
})
export class Split {
  readonly tabs = TABS;
  readonly step = signal<'select' | 'upload' | 'options' | 'process' | 'done'>('select');
  readonly percent = signal(0);
  readonly pageCount = signal(0);
  readonly thumbnails = signal<string[]>([]);

  readonly tab = signal<'range' | 'pages'>('range');
  readonly rangeMode = signal<'custom' | 'fixed'>('custom');
  readonly extractMode = signal<'all' | 'select'>('all');
  readonly ranges = signal<Range[]>([]);
  readonly fixedSize = signal(1);
  readonly selected = signal<ReadonlySet<number>>(new Set());
  readonly mergeOutput = signal(false);

  readonly allPages = computed(() => pages(1, this.pageCount()));

  /** The ranges shown in the preview for the range tab. */
  readonly previewRanges = computed<Range[]>(() => {
    if (this.rangeMode() === 'custom') return this.ranges();
    const size = this.fixedSize();
    return Array.from({ length: Math.ceil(this.pageCount() / size) }, (_, i) => ({
      from: i * size + 1,
      to: Math.min((i + 1) * size, this.pageCount()),
    }));
  });

  /** Page numbers of each PDF that will be created. */
  readonly outputs = computed<number[][]>(() => {
    let groups: number[][];
    let canMerge: boolean;
    if (this.tab() === 'range') {
      groups = this.previewRanges().map((r) => pages(r.from, r.to));
      canMerge = this.rangeMode() === 'custom';
    } else {
      canMerge = this.extractMode() === 'select';
      groups = this.allPages()
        .filter((n) => !canMerge || this.selected().has(n))
        .map((n) => [n]);
    }
    return canMerge && this.mergeOutput() && groups.length ? [groups.flat()] : groups;
  });

  private source: PDFDocument | null = null;
  private baseName = '';
  private result: Output | null = null;

  async open([file]: File[]) {
    this.step.set('upload');
    this.percent.set(0);
    try {
      const bytes = await file.arrayBuffer();
      const source = await PDFDocument.load(bytes); // rejects broken or encrypted files
      const thumbnails = await renderThumbnails(bytes, Infinity, (done, total) =>
        this.percent.set(Math.round((done / total) * 100)),
      );
      this.load(source, file.name);
      this.thumbnails.set(thumbnails);
      this.step.set('options');
    } catch (e) {
      console.error(e);
      alert(`Could not read: ${file.name}`);
      this.step.set('select');
    }
  }

  load(source: PDFDocument, fileName: string) {
    this.source = source;
    this.baseName = fileName.replace(/\.pdf$/i, '');
    const count = source.getPageCount();
    this.pageCount.set(count);
    this.ranges.set([{ from: 1, to: count }]);
    this.selected.set(new Set(pages(1, count)));
    this.fixedSize.set(1);
    this.mergeOutput.set(false);
  }

  /** Keeps typed page numbers inside the document and `from <= to`. */
  setRange(index: number, key: keyof Range, input: HTMLInputElement) {
    const value = this.clamp(input.valueAsNumber);
    input.value = String(value);
    this.ranges.update((ranges) =>
      ranges.map((r, i) => {
        if (i !== index) return r;
        return key === 'from'
          ? { from: value, to: Math.max(value, r.to) }
          : { from: Math.min(value, r.from), to: value };
      }),
    );
  }

  setFixedSize(input: HTMLInputElement) {
    const value = this.clamp(input.valueAsNumber);
    input.value = String(value);
    this.fixedSize.set(value);
  }

  addRange() {
    this.ranges.update((r) => [
      ...r,
      { from: this.clamp(r[r.length - 1].to + 1), to: this.pageCount() },
    ]);
  }

  removeRange(index: number) {
    this.ranges.update((r) => r.filter((_, i) => i !== index));
  }

  private dragged: number | null = null;

  dragStart(index: number) {
    this.dragged = index;
  }

  drop(index: number) {
    if (this.dragged !== null) this.moveRange(this.dragged, index);
    this.dragged = null;
  }

  /** Range order is the order of the output files, and of pages when merged. */
  moveRange(from: number, to: number) {
    const ranges = [...this.ranges()];
    if (to < 0 || to >= ranges.length) return;
    ranges.splice(to, 0, ...ranges.splice(from, 1));
    this.ranges.set(ranges);
  }

  toggle(page: number) {
    const selected = new Set(this.selected());
    if (!selected.delete(page)) selected.add(page);
    this.selected.set(selected);
  }

  async split() {
    const source = this.source;
    const outputs = this.outputs();
    if (!source || !outputs.length) return;

    this.step.set('process');
    try {
      const files: Output[] = [];
      for (const [i, group] of outputs.entries()) {
        const pdf = await PDFDocument.create();
        const copied = await pdf.copyPages(
          source,
          group.map((n) => n - 1),
        );
        copied.forEach((page) => pdf.addPage(page));
        const suffix = outputs.length === 1 ? 'split' : String(i + 1);
        files.push({
          name: `${this.baseName}_${suffix}.pdf`,
          bytes: await pdf.save(),
          type: 'application/pdf',
        });
      }
      this.result = await bundle(files, `${this.baseName}_split.zip`);
      this.step.set('done');
    } catch (e) {
      console.error(e);
      alert('Error splitting PDF');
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
    this.source = null;
    this.thumbnails.set([]);
    this.step.set('select');
  }

  private clamp(value: number) {
    return Math.min(Math.max(Math.trunc(value) || 1, 1), this.pageCount());
  }
}
