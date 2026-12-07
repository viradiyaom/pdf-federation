import { loadRemoteModule } from '@angular-architects/native-federation';
import { Type } from '@angular/core';
import { Route, Routes } from '@angular/router';

import { ToolUnavailable } from './pages/tool-unavailable';

/** A route served by a remote. Shows a message instead of failing if the remote is down. */
const tool = (path: string, remote: string, component: string, title: string): Route => ({
  path,
  title: `${title} | iLovePDF`,
  loadComponent: () =>
    loadRemoteModule(remote, `./${component}`)
      .then((m) => m[component] as Type<unknown>)
      .catch((err) => {
        console.error(err);
        return ToolUnavailable;
      }),
});

export const routes: Routes = [
  {
    path: '',
    title: 'iLovePDF | Online PDF tools for PDF lovers',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  tool('merge_pdf', 'mfe1', 'Merge', 'Merge PDF'),
  tool('split_pdf', 'mfe2', 'Split', 'Split PDF'),
  tool('compress_pdf', 'mfe3', 'Compress', 'Compress PDF'),
  tool('pdf_to_word', 'mfe4', 'PdfToWord', 'PDF to Word'),
  { path: '**', redirectTo: '' },
];
