import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

const TOOLS = [
  { path: '/merge_pdf', label: 'Merge PDF' },
  { path: '/split_pdf', label: 'Split PDF' },
  { path: '/compress_pdf', label: 'Compress PDF' },
  { path: '/pdf_to_word', label: 'PDF to Word' },
];

@Component({
  selector: 'app-done-screen',
  imports: [RouterLink],
  template: `
    <div
      class="flex min-h-[calc(100vh-60px)] flex-col items-center bg-[#f4f3f9] px-6 py-8 text-[#33333b]"
    >
      <h2 class="text-[28px] font-bold">{{ title() }}</h2>
      <div class="mt-6 flex items-center gap-3">
        <button
          type="button"
          class="h-9 w-9 cursor-pointer rounded-full bg-[#47474f] text-white"
          aria-label="Back to files"
          title="Back to files"
          (click)="back.emit()"
        >
          ←
        </button>
        <button
          type="button"
          class="cursor-pointer rounded-xl bg-[#e5322d] px-12 py-6 text-2xl font-bold text-white shadow-md"
          (click)="download.emit()"
        >
          ⤓ {{ downloadLabel() }}
        </button>
        <button
          type="button"
          class="h-9 w-9 cursor-pointer rounded-full bg-[#e5322d] text-white"
          aria-label="Delete files and start over"
          title="Delete files and start over"
          (click)="remove.emit()"
        >
          🗑
        </button>
      </div>

      <ng-content />

      <nav class="mt-12 w-full max-w-[780px] rounded-xl border border-gray-300 bg-white p-6">
        <h3 class="mb-4 font-bold">Continue to...</h3>
        <div class="grid gap-2 sm:grid-cols-3">
          @for (link of links(); track link.path) {
            <a
              [routerLink]="link.path"
              class="flex justify-between p-3 text-sm font-bold text-[#33333b] no-underline hover:text-[#e5322d]"
            >
              {{ link.label }} <span aria-hidden="true">›</span>
            </a>
          }
        </div>
      </nav>
    </div>
  `,
})
export class DoneScreen {
  readonly title = input.required<string>();
  readonly downloadLabel = input.required<string>();
  /** Route of the current tool, left out of "Continue to". */
  readonly current = input.required<string>();
  readonly links = computed(() => TOOLS.filter((tool) => tool.path !== this.current()));
  readonly download = output<void>();
  readonly back = output<void>();
  readonly remove = output<void>();
}
