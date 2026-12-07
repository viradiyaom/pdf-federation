import { Component } from '@angular/core';

@Component({
  selector: 'app-tool-unavailable',
  template: `
    <div class="px-6 py-24 text-center" role="alert">
      <h1 class="text-3xl font-bold">This tool is unavailable right now</h1>
      <p class="mt-4">Check your connection, then reload the page.</p>
    </div>
  `,
})
export class ToolUnavailable {}
