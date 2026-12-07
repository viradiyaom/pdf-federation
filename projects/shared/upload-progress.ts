import { Component, input } from '@angular/core';

@Component({
  selector: 'app-upload-progress',
  template: `
    <div
      class="fixed inset-0 z-[10000] flex flex-col items-center bg-[#f4f3f9] px-6 pt-10 text-[#33333b]"
    >
      <img src="ilovepdf.svg" alt="iLovePDF" class="w-[120px]" />
      <h2 class="mt-24 text-[28px] font-bold">{{ title() }}</h2>
      <div
        class="mt-10 h-6 w-full max-w-[800px] bg-white"
        role="progressbar"
        aria-label="Upload progress"
        [attr.aria-valuenow]="percent()"
      >
        <div class="h-full bg-[#e5322d] transition-all" [style.width.%]="percent()"></div>
      </div>
      <p class="mt-6 text-[42px] font-bold">{{ percent() }}%</p>
      <p class="text-[28px]">UPLOADED</p>
    </div>
  `,
})
export class UploadProgress {
  readonly title = input.required<string>();
  readonly percent = input.required<number>();
}
