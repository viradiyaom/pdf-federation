import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { PDFDocument } from 'pdf-lib';
import { Merge } from './merge';

describe('Merge', () => {
  let component: Merge;
  let fixture: ComponentFixture<Merge>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Merge],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Merge);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('merges files in the arranged order', async () => {
    const pdf = async (width: number) => {
      const doc = await PDFDocument.create();
      doc.addPage([width, 100]);
      return (await doc.save()).slice().buffer;
    };
    component.files.set([
      { id: 0, name: 'b.pdf', bytes: await pdf(200), thumbnail: '' },
      { id: 1, name: 'a.pdf', bytes: await pdf(100), thumbnail: '' },
    ]);
    component.sortByName();
    component.move(0, 1);
    component.move(1, 5); // out of range, ignored
    await component.merge();

    const merged = await PDFDocument.load(component['mergedPdfBytes']!);
    expect(merged.getPages().map((p) => p.getWidth())).toEqual([200, 100]);
    expect(component.step()).toBe('done');
  });
});
