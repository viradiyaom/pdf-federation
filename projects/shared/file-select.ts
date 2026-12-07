import { Component, input, output } from '@angular/core';
import { FileDrop } from './file-drop';

/** The first screen of every tool. */
@Component({
  selector: 'app-file-select',
  imports: [FileDrop],
  template: `
    <div class="tool" (appFileDrop)="pick($event)">
      <div class="tool__workarea">
        <div class="tool__header">
          <h1 class="tool__header__title">{{ title() }}</h1>
          <h2 class="tool__header__subtitle">{{ subtitle() }}</h2>
        </div>
        <label
          class="mx-auto mt-6 flex w-[330px] max-w-full cursor-pointer items-center justify-center rounded-xl bg-[#e5322d] py-7 text-2xl text-white shadow-md focus-within:ring-4 hover:bg-[#d62b26]"
        >
          {{ multiple() ? 'Select PDF files' : 'Select PDF file' }}
          <input
            type="file"
            accept="application/pdf,.pdf"
            class="sr-only"
            [multiple]="multiple()"
            (change)="onChange($event)"
          />
        </label>
        <p class="mt-3 text-center text-sm text-[#47474f]">or drop PDFs here</p>
      </div>
    </div>
  `,
})
export class FileSelect {
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  readonly multiple = input(true);
  readonly files = output<File[]>();

  onChange(event: Event) {
    const input = event.target as HTMLInputElement;
    this.pick(Array.from(input.files ?? []));
    input.value = ''; // allow picking the same file again
  }

  pick(files: File[]) {
    if (files.length) this.files.emit(this.multiple() ? files : files.slice(0, 1));
  }
}
