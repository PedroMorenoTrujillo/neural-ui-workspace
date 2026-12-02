import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';
import { NeuSelectHarness } from './harnesses';

export class NeuFilterBuilderHarness extends ComponentHarness {
  static hostSelector = 'neu-filter-builder';
  private readonly rootGroup = this.locatorFor(
    new HarnessPredicate(NeuFilterBuilderGroupHarness, { ancestor: ':scope >' }),
  );
  private readonly footerButton = (index: number) =>
    this.locatorFor(`:scope > .neu-filter-builder__footer > button:nth-of-type(${index})`)();
  private readonly validationMessage = this.locatorForOptional(
    ':scope > .neu-filter-builder__status[role="status"]',
  );

  getRootGroup(): Promise<NeuFilterBuilderGroupHarness> {
    return this.rootGroup();
  }

  /** Applies a draft in explicit-commit mode. */
  async apply(): Promise<void> {
    await (await this.footerButton(2)).click();
  }

  async reset(): Promise<void> {
    await (await this.footerButton(1)).click();
  }

  async getValidationMessage(): Promise<string | null> {
    const message = await this.validationMessage();
    return message ? message.text() : null;
  }
}

export class NeuFilterBuilderGroupHarness extends ComponentHarness {
  static hostSelector = 'fieldset';
  private readonly groups = this.locatorForAll(
    new HarnessPredicate(NeuFilterBuilderGroupHarness, {
      ancestor: ':scope > .neu-filter-builder__entry--group >',
    }),
  );
  private readonly conditions = this.locatorForAll(
    new HarnessPredicate(NeuFilterBuilderConditionHarness, { ancestor: ':scope >' }),
  );
  private readonly operator = this.locatorFor(
    new HarnessPredicate(NeuSelectHarness, { selector: '.neu-filter-builder__operator' }),
  );
  private readonly actionButton = (index: number) =>
    this.locatorFor(`:scope > .neu-filter-builder__actions > button:nth-of-type(${index})`)();

  /** Returns the groups immediately inside this group in display order. */
  getGroups(): Promise<NeuFilterBuilderGroupHarness[]> {
    return this.groups();
  }

  /** Returns the conditions immediately inside this group in display order. */
  getConditions(): Promise<NeuFilterBuilderConditionHarness[]> {
    return this.conditions();
  }

  async addCondition(): Promise<void> {
    await (await this.actionButton(1)).click();
  }

  async addGroup(): Promise<void> {
    await (await this.actionButton(2)).click();
  }

  async setOperator(label: string | RegExp): Promise<void> {
    await (await this.operator()).selectOption(label);
  }
}

export class NeuFilterBuilderConditionHarness extends ComponentHarness {
  static hostSelector = '.neu-filter-builder__entry:not(.neu-filter-builder__entry--group)';
  private readonly selects = this.locatorForAll(
    new HarnessPredicate(NeuSelectHarness, {
      ancestor: ':scope > .neu-filter-builder__condition >',
    }),
  );
  private readonly value = this.locatorFor(
    ':scope > .neu-filter-builder__condition > :is(neu-input, neu-number-input) input',
  );
  private readonly removeButton = this.locatorFor(':scope > button');

  async setField(label: string | RegExp): Promise<void> {
    const [field] = await this.selects();
    if (!field) throw new Error('Neural UI filter field was not found.');
    await field.selectOption(label);
  }

  async setRule(label: string | RegExp): Promise<void> {
    const [, rule] = await this.selects();
    if (!rule) throw new Error('Neural UI filter rule was not found.');
    await rule.selectOption(label);
  }

  /** Sets text in the built-in text or number editor. */
  async setValue(value: string): Promise<void> {
    const input = await this.value();
    if (await input.getProperty<boolean>('disabled')) return;
    await input.setInputValue(value);
    await input.dispatchEvent('input');
  }

  async remove(): Promise<void> {
    await (await this.removeButton()).click();
  }
}
