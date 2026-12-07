import { Component, input, output } from '@angular/core';
import { FileDrop } from './file-drop';
import { isPdf, PdfFile } from './files';

/** File cards on the left, tool options (projected) and the action button on the right. */
@Component({
  selector: 'app-tool-layout',
  imports: [FileDrop],
  template: `
    <div
      class="flex min-h-[calc(100vh-60px)] flex-col bg-[#f4f3f9] text-[#33333b] lg:flex-row"
      (appFileDrop)="add.emit($event)"
    >
      <section class="relative flex-1 px-6 py-16 lg:px-24">
        <ul class="flex flex-wrap justify-center gap-2">
          @for (file of files(); track file.id) {
            <li class="group relative w-[198px] rounded-lg bg-white p-3 shadow-sm">
              <button
                type="button"
                class="absolute top-2 right-2 h-7 w-7 cursor-pointer rounded-full bg-white opacity-0 shadow group-hover:opacity-100 focus:opacity-100"
                [attr.aria-label]="'Remove ' + file.name"
                (click)="remove.emit(file.id)"
              >
                ✕
              </button>
              <div class="flex h-[200px] items-center justify-center p-4">
                @if (file.thumbnail) {
                  <img [src]="file.thumbnail" alt="" class="max-h-full max-w-full shadow-md" />
                } @else {
                  <span class="font-bold text-[#e5322d]">PDF</span>
                }
              </div>
              <p class="truncate text-center text-sm" [title]="file.name">{{ file.name }}</p>
            </li>
          }
        </ul>

        <label
          class="absolute top-14 right-6 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#e5322d] text-3xl text-white shadow-md focus-within:ring-4"
          title="Add more files"
        >
          +
          <span class="absolute -top-2 -left-2 rounded-full bg-black px-2 text-xs leading-5">
            {{ files().length }}
          </span>
          <input
            type="file"
            multiple
            accept="application/pdf,.pdf"
            class="sr-only"
            aria-label="Add more files"
            (change)="onChange($event)"
          />
        </label>
      </section>

      <aside
        class="flex flex-col border-l border-gray-300 bg-white lg:sticky lg:top-0 lg:h-[calc(100vh-60px)] lg:w-[440px]"
      >
        <h2 class="border-b border-gray-300 py-5 text-center text-2xl font-bold">{{ title() }}</h2>
        <div class="min-h-0 flex-1 overflow-y-auto p-6"><ng-content /></div>
        <div class="p-6">
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-center gap-4 rounded-xl bg-[#e5322d] py-6 text-2xl font-bold text-white shadow-lg hover:bg-[#d62b26]"
            (click)="action.emit()"
          >
            {{ actionLabel() }}
            <span
              class="flex h-6 w-6 items-center justify-center rounded-full bg-white text-base text-[#e5322d]"
              aria-hidden="true"
              >→</span
            >
          </button>
        </div>
      </aside>
    </div>
  `,
})
export class ToolLayout {
  readonly title = input.required<string>();
  readonly actionLabel = input.required<string>();
  readonly files = input.required<PdfFile[]>();
  readonly add = output<File[]>();
  readonly remove = output<number>();
  readonly action = output<void>();

  onChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter(isPdf);
    input.value = '';
    if (files.length) this.add.emit(files);
  }
}
