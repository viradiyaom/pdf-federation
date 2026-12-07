import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgClass } from '@angular/common';

export type FilterCategory = 'all' | 'organize' | 'optimize' | 'convert';

@Component({
  selector: 'app-home',
  imports: [RouterLink, NgClass],
  templateUrl: './home.html',
})
export class Home {
  readonly activeFilter = signal<FilterCategory>('all');

  readonly isFiltered = computed(() => this.activeFilter() !== 'all');

  setFilter(filter: FilterCategory): void {
    this.activeFilter.set(filter);
  }

  isVisible(category: string): boolean {
    const active = this.activeFilter();
    return active === 'all' || category === active;
  }
}
