import { isPlatformServer } from '@angular/common';
import { Component, Directive, inject, input, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { NeuTableCheckboxComponent } from '../selection/neu-table-checkbox.component';
import {
  NeuTableQueryControlsComponent,
  type TableQueryControls,
} from './neu-table-query-controls.component';

const serverControls = makeStateKey<boolean>('neu-table-query-controls-ssr');

// A server without incremental hydration renders only a placeholder.
// Advertise hydration to the browser only when the deferred content actually ran.
@Directive({ selector: '[neuTableSsrControl]' })
class NeuTableSsrControlDirective {
  constructor() {
    if (isPlatformServer(inject(PLATFORM_ID))) inject(TransferState).set(serverControls, true);
  }
}

export interface TableSelectionControls {
  readonly checked: boolean;
  readonly indeterminate: boolean;
  readonly disabled: boolean;
  readonly ariaLabel: string;
  readonly activate: (event: MouseEvent) => void;
  readonly enter: (event: Event) => void;
}

/** SSR renders the optional controls; CSR does not require hydration providers. */
@Component({
  selector: 'neu-table-query-host',
  imports: [NeuTableQueryControlsComponent, NeuTableCheckboxComponent, NeuTableSsrControlDirective],
  template: `
    @if (controls().selection; as selection) {
      @if (hydrate) {
        @defer (on immediate; hydrate on immediate) {
          <neu-table-checkbox neuTableSsrControl [controls]="selection"
            (activate)="selection.activate($event)" (keydown.enter)="selection.enter($event)" />
        }
      } @else {
        @defer (on immediate) {
          <neu-table-checkbox [controls]="selection"
            (activate)="selection.activate($event)" (keydown.enter)="selection.enter($event)" />
        }
      }
    } @else if (hydrate) {
      @defer (on immediate; hydrate on immediate) {
        <neu-table-query-controls neuTableSsrControl [controls]="controls()" />
      }
    } @else {
      @defer (on immediate) {
        <neu-table-query-controls [controls]="controls()" />
      }
    }
  `,
  styles: ':host { display: contents; }',
})
export class NeuTableQueryHostComponent {
  readonly controls = input<TableQueryControls & { readonly selection?: TableSelectionControls }>({});
  protected readonly hydrate: boolean;

  constructor() {
    const state = inject(TransferState);
    this.hydrate = isPlatformServer(inject(PLATFORM_ID)) || state.get(serverControls, false);
  }
}
