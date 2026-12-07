import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { PDFDocument } from 'pdf-lib';
import { Split } from './split';

describe('Split', () => {
  let component: Split;
  let fixture: ComponentFixture<Split>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Split],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Split);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('works out which pages go into each file', async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 5; i++) doc.addPage();
    component.load(doc, 'a.pdf');

    expect(component.outputs()).toEqual([[1, 2, 3, 4, 5]]);

    const input = document.createElement('input');
    input.type = 'number';
    input.value = '2';
    component.setRange(0, 'to', input);
    component.addRange();
    expect(component.outputs()).toEqual([
      [1, 2],
      [3, 4, 5],
    ]);

    input.value = '99'; // clamped to the last page
    component.setRange(0, 'from', input);
    expect(component.ranges()[0]).toEqual({ from: 5, to: 5 });

    component.rangeMode.set('fixed');
    component.fixedSize.set(2);
    expect(component.outputs()).toEqual([[1, 2], [3, 4], [5]]);

    component.tab.set('pages');
    expect(component.outputs().length).toBe(5);
    component.extractMode.set('select');
    component.toggle(2);
    component.mergeOutput.set(true);
    expect(component.outputs()).toEqual([[1, 3, 4, 5]]);

    await component.split();
    expect(component.step()).toBe('done');
    const result = await PDFDocument.load(component['result']!.bytes);
    expect(result.getPageCount()).toBe(4);
  });
});
