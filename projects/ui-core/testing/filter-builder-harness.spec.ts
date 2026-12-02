import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { NeuFilterBuilderComponent } from '@neural-ui/core/filter-builder';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuFilterBuilderHarness } from './public_api';

describe('NeuFilterBuilderHarness', () => {
  it('builds and commits a nested condition through the displayed controls', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: NEURAL_LOCALE, useValue: 'es' }] });
    const fixture = TestBed.createComponent(NeuFilterBuilderComponent);
    fixture.componentRef.setInput('commit', 'explicit');
    fixture.componentRef.setInput('fields', [
      { field: 'name', label: 'Nombre' },
      { field: 'priority', label: 'Prioridad', rules: ['equals', 'between'], type: 'number' },
    ]);
    const proposals = vi.fn();
    fixture.componentInstance.valueChange.subscribe(proposals);
    const builder = await TestbedHarnessEnvironment.harnessForFixture(fixture, NeuFilterBuilderHarness);
    const root = await builder.getRootGroup();

    await root.addGroup();
    const [group] = await root.getGroups();
    expect(await root.getConditions()).toHaveLength(0);
    await group!.addCondition();
    await group!.setOperator('Cualquier condición');
    const [condition] = await group!.getConditions();
    await condition!.setField('Prioridad');
    await condition!.setRule('Entre');
    expect(await builder.getValidationMessage()).toContain('Completa los valores');
    await builder.apply();
    expect(proposals).not.toHaveBeenCalled();

    await condition!.setValue('2, 5');
    expect(await builder.getValidationMessage()).toBeNull();
    expect(proposals).not.toHaveBeenCalled();
    await builder.apply();
    expect(proposals).toHaveBeenCalledExactlyOnceWith({
      kind: 'group',
      operator: 'and',
      children: [{
        kind: 'group',
        operator: 'or',
        children: [{ kind: 'condition', field: 'priority', rule: 'between', value: [2, 5] }],
      }],
    });

    await condition!.remove();
    expect(await group!.getConditions()).toHaveLength(0);
    await builder.reset();
    expect(await root.getGroups()).toHaveLength(0);
  });
});
