import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, ViewEncapsulation, input } from '@angular/core';

/** Both bindings reference the element carrying neuTooltip. */
export interface NeuTooltipTemplateContext {
  readonly $implicit: HTMLElement;
  readonly trigger: HTMLElement;
}

/** @internal — componente flotante del tooltip, renderizado vía CDK Portal / floating tooltip component, rendered via CDK Portal */
@Component({
  selector: 'neu-tooltip-overlay',
  imports: [NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'neu-tooltip',
    role: 'tooltip',
    '[id]': 'tooltipId()',
  },
  template: `
    <span class="neu-tooltip__text">
      @let content = text();
      @if (typeof content === 'string') {
        {{ content }}
      } @else {
        <ng-container [ngTemplateOutlet]="content" [ngTemplateOutletContext]="context()" />
      }
    </span>
  `,
  styleUrl: './neu-tooltip.component.scss',
})
export class NeuTooltipOverlayComponent {
  readonly text = input.required<string | TemplateRef<NeuTooltipTemplateContext>>();
  readonly context = input<NeuTooltipTemplateContext>();
  readonly tooltipId = input<string>('');
}
