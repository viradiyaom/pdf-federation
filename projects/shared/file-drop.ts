import { Directive, output } from '@angular/core';
import { isPdf } from './files';

/**
 * Accepts PDFs dropped anywhere in the window.
 * Without it the browser would leave the app and open the dropped file.
 */
@Directive({
  selector: '[appFileDrop]',
  host: { '(window:dragover)': 'onDragOver($event)', '(window:drop)': 'onDrop($event)' },
})
export class FileDrop {
  readonly appFileDrop = output<File[]>();

  onDragOver(event: DragEvent) {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  }

  onDrop(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files).filter(isPdf);
    if (files.length) this.appFileDrop.emit(files);
  }
}
