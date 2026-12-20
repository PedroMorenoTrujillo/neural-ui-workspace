import {
  Component,
  DestroyRef,
  ViewEncapsulation,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuTooltipDirective } from '@neural-ui/core/tooltip';
import { NeuResponsiveState } from '@neural-ui/core/internal';

export interface NeuStepperStep {
  /** Etiqueta del paso / Step label */
  label: string;
  /** Descripción corta opcional / Optional short description */
  description?: string;
  /** Marca el paso como completado externamente / Marks the step as completed externally */
  completed?: boolean;
  /** Desactiva el paso / Disables the step */
  disabled?: boolean;
}

/**
 * NeuralUI Stepper Component
 *
 * Wizard paso a paso con estado de completado, lineal u opcional.
 * Expone métodos next() / prev() y emite stepChange.
 *
 * Uso:
 *   <neu-stepper [steps]="steps" [activeStep]="step" (stepChange)="step = $event">
 *     @switch (step) {
 *       @case (0) { <p>Datos de contacto</p> }
 *       @case (1) { <p>Dirección de entrega</p> }
 *     }
 *   </neu-stepper>
 */
@Component({
  selector: 'neu-stepper',
  imports: [NeuTooltipDirective],
  encapsulation: ViewEncapsulation.None,
  template: `
    <!-- Cabecera de pasos -->
    <div class="neu-stepper">
      <div class="neu-stepper__header">
        @for (step of steps(); track $index; let i = $index; let last = $last) {
          <div
            class="neu-stepper__step"
            [class.neu-stepper__step--active]="i === activeStep()"
            [class.neu-stepper__step--completed]="isCompleted(i)"
            [class.neu-stepper__step--disabled]="step.disabled"
          >
            @if (!last) {
              <div
                class="neu-stepper__connector"
                [class.neu-stepper__connector--done]="isCompleted(i) || i < activeStep()"
              ></div>
            }
            <button
              class="neu-stepper__step-btn"
              type="button"
              [disabled]="step.disabled"
              [attr.aria-current]="i === activeStep() ? 'step' : null"
              [attr.aria-label]="
                stepAriaLabel(step, i)
              "
              [neuTooltip]="stepTooltip(step)"
              [neuTooltipDisabled]="!isCompact()"
              neuTooltipPosition="bottom"
              (click)="goTo(i)"
            >
              <span class="neu-stepper__indicator">
                @if (isCompleted(i)) {
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                } @else {
                  {{ i + 1 }}
                }
              </span>
              <span class="neu-stepper__step-info">
                <span class="neu-stepper__step-label">{{ step.label }}</span>
                @if (step.description) {
                  <span class="neu-stepper__step-desc">&ngsp;{{ step.description }}</span>
                }
              </span>
            </button>
          </div>
        }
      </div>

      <!-- Panel de contenido -->
      <div class="neu-stepper__content">
        <ng-content />
      </div>
    </div>
  `,
  styleUrl: './neu-stepper.component.scss',
})
export class NeuStepperComponent {
  private readonly responsive = inject(NeuResponsiveState);
  private readonly document = inject(DOCUMENT);
  private readonly locale = inject(NEURAL_LOCALE);
  private readonly activeLocale = signal(this.document.documentElement.lang || this.locale);
  private readonly destroyRef = inject(DestroyRef);
  constructor() {
    const Observer = this.document.defaultView?.MutationObserver;
    if (!Observer) return;
    const observer = new Observer(() => this.activeLocale.set(this.document.documentElement.lang || this.locale));
    observer.observe(this.document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  /** Pasos del wizard / Wizard steps */
  steps = input<NeuStepperStep[]>([]);

  /** Índice del paso activo (0-based) / Active step index (0-based) */
  activeStep = input<number>(0);

  /** Si true, solo permite ir hacia adelante secuencialmente / If true, only allows moving forward sequentially */
  linear = input<boolean>(false);

  /** Emite el nuevo índice al cambiar / Emits the new index on change */
  stepChange = output<number>();

  readonly isCompact = this.responsive.observe('(max-width: 767px)');

  readonly isCompleted = (i: number) =>
    (this.steps()[i]?.completed ?? false) || i < this.activeStep();

  readonly stepTooltip = (step: NeuStepperStep) =>
    step.description ? `${step.label} - ${step.description}` : step.label;

  readonly stepAriaLabel = (step: NeuStepperStep, index?: number) => {
    if (index === undefined) return this.stepTooltip(step);
    const es = this.activeLocale().toLowerCase().startsWith('es');
    const position = (es ? 'Paso ' : 'Step ') + (index + 1);
    const text = step.description ? `${step.label} ${step.description}` : step.label;
    const count = this.steps().length;
    const total = count > 1 ? ` (${count} ${es ? 'pasos' : 'steps'})` : '';
    const completed = this.isCompleted(index) ? (es ? ', completado' : ', completed') : '';
    return `${position}. ${text}${total}${completed}`;
  };

  goTo(i: number): void {
    const step = this.steps()[i];
    if (!step || step.disabled || i === this.activeStep()) return;
    if (this.linear() && i > this.activeStep() + 1 && !this.isCompleted(this.activeStep())) return;
    this.stepChange.emit(i);
  }

  /** Proposes the adjacent enabled step; completion stays application-owned. */
  next(): void {
    const current = this.activeStep();
    this.goTo(current + 1);
  }

  prev(): void {
    const current = this.activeStep();
    this.goTo(current - 1);
  }
}
