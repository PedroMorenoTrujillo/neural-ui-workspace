import {
  afterNextRender,
  Component,
  computed,
  input,
  signal,
  viewChild,
  type InputSignal,
} from '@angular/core';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuSelectComponent } from '@neural-ui/core/select';
import type {
  NeuFilterExpression,
  NeuFilterOperator,
  NeuTableColumn,
  NeuTableLabels,
  NeuTableMessage,
} from '../../../public/neu-table.types';
import { tableMessage } from '../../semantics/neu-table-labels';
import {
  appendNeuTableFilterCondition,
  isNeuTableFilterRule,
  neuTableFilterValueFromText,
  type NeuTableFilterRule,
} from '../../query-ui/neu-table-query-transitions';

@Component({
  selector: 'neu-table-advanced-filter-builder',
  standalone: true,
  imports: [NeuButtonComponent, NeuInputComponent, NeuSelectComponent],
  template: `
    <section
      class="neu-table2__filter-builder"
      role="dialog"
      aria-modal="false"
      [attr.aria-label]="text('advancedFilters')"
      (keydown.escape)="!$event.defaultPrevented && cancel()"
    >
      <neu-select #fieldSelector [label]="text('field')" [floatingLabel]="true" [fluid]="true"
        [options]="fieldOptions()" [clearable]="false" [value]="selectedField()"
        (valueChange)="setField($event)" />
      <neu-select [label]="text('rule')" [floatingLabel]="true" [fluid]="true"
        [options]="ruleOptions()" [clearable]="false" [value]="activeRule()" (valueChange)="setRule($event)" />
      @if (needsValue()) {
        <neu-input [label]="text('value')" [value]="value()" (valueChange)="value.set($event)" />
      }
      <neu-select [label]="text('join')" [floatingLabel]="true" [fluid]="true"
        [options]="operators()" [clearable]="false" [value]="operator()" (valueChange)="setOperator($event)" />
      <div class="neu-table2__filter-actions">
        <button neu-button type="button" size="sm" (click)="apply()">{{ text('applyAdvancedFilter') }}</button>
        <button neu-button type="button" size="sm" variant="outline" (click)="cancel()">{{ text('cancelAdvancedFilter') }}</button>
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      position: absolute;
      inset-inline-end: 0;
      z-index: 8;
      inline-size: min(24rem, calc(100vw - 2rem));
    }

    .neu-table2__filter-builder {
      display: grid;
      gap: 0.75rem;
      padding: 1rem;
      border: 1px solid var(--neu-border, currentColor);
      border-radius: 0.5rem;
      background: var(--neu-surface, Canvas);
      box-shadow: 0 0.75rem 2rem color-mix(in srgb, currentColor 18%, transparent);
    }

    .neu-table2__filter-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

  `,
})
export class NeuTableAdvancedFilterBuilderComponent<T extends object, F extends string> {
  private readonly fieldSelector = viewChild.required<NeuSelectComponent>('fieldSelector');
  readonly messages = input<NeuTableLabels['messages']>();
  protected readonly text = (key: NeuTableMessage) => tableMessage(this.messages(), key);
  readonly columns: InputSignal<readonly NeuTableColumn<T, F>[]> = input.required();
  readonly filters: InputSignal<NeuFilterExpression<F> | null> = input.required();
  readonly applyFilters: InputSignal<(filters: NeuFilterExpression<F>) => void> = input.required();
  readonly close: InputSignal<() => void> = input.required();

  protected readonly filterableColumns = computed(() =>
    this.columns().filter((column) => column.filter !== undefined),
  );
  protected readonly fieldOptions = computed(() => this.filterableColumns().map(column => ({
    value: column.filter!.field,
    label: column.header,
  })));
  protected readonly ruleOptions = computed(() => this.rules().map(rule => ({
    value: rule,
    label: this.text(rule),
  })));
  protected readonly operators = computed(() => [
    { value: 'and', label: this.text('and') },
    { value: 'or', label: this.text('or') },
  ]);
  protected readonly field = signal<F | null>(null);
  protected readonly rule = signal<NeuTableFilterRule | null>(null);
  protected readonly value = signal('');
  protected readonly operator = signal<NeuFilterOperator>('and');
  protected readonly selectedColumn = computed(() => {
    const field = this.field();
    return (
      this.filterableColumns().find((column) => column.filter?.field === field) ??
      this.filterableColumns()[0] ??
      null
    );
  });
  protected readonly selectedField = computed(() => this.selectedColumn()?.filter?.field ?? null);
  protected readonly rules = computed<readonly NeuTableFilterRule[]>(() => {
    const rules = this.selectedColumn()?.filter?.rules.filter(isNeuTableFilterRule) ?? [];
    return rules.length > 0 ? rules : ['equals'];
  });
  protected readonly activeRule = computed(() => {
    const rule = this.rule();
    if (rule !== null && this.rules().includes(rule)) return rule;
    const preferred = this.selectedColumn()?.filter?.defaultRule;
    return preferred !== undefined && isNeuTableFilterRule(preferred)
      ? preferred
      : this.rules()[0]!;
  });
  protected readonly needsValue = computed(
    () => !['isNull', 'isNotNull', 'isEmpty', 'isNotEmpty'].includes(this.activeRule()),
  );

  constructor() {
    afterNextRender(() => this.fieldSelector().focus());
  }

  protected readonly setField = (field: unknown) => {
    const column = this.filterableColumns().find((candidate) => candidate.filter?.field === field);
    if (!column?.filter) return;
    this.field.set(column.filter.field);
    const rule = column.filter.defaultRule;
    this.rule.set(rule !== undefined && isNeuTableFilterRule(rule) ? rule : 'equals');
  };
  protected readonly setRule = (rule: unknown) => {
    if (typeof rule === 'string' && isNeuTableFilterRule(rule)) this.rule.set(rule);
  };
  protected readonly setOperator = (operator: unknown) => {
    if (operator === 'and' || operator === 'or') this.operator.set(operator);
  };
  protected readonly cancel = () => this.close()();
  protected readonly apply = () => {
    const column = this.selectedColumn();
    if (column?.filter === undefined) return;
    const rule = this.activeRule();
    this.applyFilters()(
      appendNeuTableFilterCondition(
        this.filters(),
        {
          kind: 'condition',
          field: column.filter.field,
          rule,
          value: neuTableFilterValueFromText(rule, this.value()),
        },
        this.operator(),
      ),
    );
    this.close()();
  };
}
