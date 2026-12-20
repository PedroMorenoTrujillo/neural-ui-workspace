import { TestBed } from '@angular/core/testing';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuStepperComponent, NeuStepperStep } from './neu-stepper.component';

const STEPS: NeuStepperStep[] = [
  { label: 'Datos personales' },
  { label: 'Dirección' },
  { label: 'Confirmación' },
];

function mk(inputs: Record<string, unknown> = {}) {
  const f = TestBed.createComponent(NeuStepperComponent);
  f.componentRef.setInput('steps', STEPS);
  for (const [k, v] of Object.entries(inputs)) {
    f.componentRef.setInput(k, v);
  }
  f.detectChanges();
  return { f, comp: f.componentInstance as any };
}

describe('NeuStepperComponent', () => {
  it('uses the injected locale when the document does not name one', async () => {
    TestBed.overrideProvider(NEURAL_LOCALE, { useValue: 'es-ES' });
    const previous = document.documentElement.lang;
    document.documentElement.lang = '';
    try {
      const { f, comp } = mk();
      expect(comp.stepAriaLabel(STEPS[0])).toBe('Datos personales');
      expect(comp.stepAriaLabel(STEPS[0], 0)).toBe('Paso 1. Datos personales (3 pasos)');
      document.documentElement.lang = 'en-US';
      await Promise.resolve();
      f.detectChanges();
      expect(comp.stepAriaLabel(STEPS[0], 0)).toBe('Step 1. Datos personales (3 steps)');
    } finally {
      document.documentElement.lang = previous;
    }
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();
  });

  // ── Rendering ─────────────────────────────────────────────────────────────

  it('should render all step labels', () => {
    const { f } = mk();
    const text = f.nativeElement.textContent;
    expect(text).toContain('Datos personales');
    expect(text).toContain('Dirección');
    expect(text).toContain('Confirmación');
  });

  it('should mark first step as active initially', () => {
    const { f } = mk();
    const active = f.nativeElement.querySelector('.neu-stepper__step--active');
    expect(active).toBeTruthy();
    expect(active.textContent).toContain('Datos personales');
  });

  it('should mark step at activeStep as active', () => {
    const { f } = mk({ activeStep: 1 });
    const active = f.nativeElement.querySelector('.neu-stepper__step--active');
    expect(active.textContent).toContain('Dirección');
  });

  it('should show description when provided', () => {
    const steps: NeuStepperStep[] = [{ label: 'Paso 1', description: 'Rellena tus datos' }];
    const { f } = mk({ steps });
    expect(f.nativeElement.textContent).toContain('Rellena tus datos');
  });

  it('keeps the visible number, label and description together in the accessible name', () => {
    const steps: NeuStepperStep[] = [{ label: 'Contact', description: 'Your details' }];
    const { f } = mk({ steps });
    const button: HTMLButtonElement = f.nativeElement.querySelector('.neu-stepper__step-btn');
    expect(button.getAttribute('aria-label')).toBe('Step 1. Contact Your details');
    expect(button.querySelector('.neu-stepper__step-info')?.textContent).toBe('Contact Your details');
  });

  it('should mark steps completed (i < activeStep)', () => {
    const { f } = mk({ activeStep: 2 });
    const completed = f.nativeElement.querySelectorAll('.neu-stepper__step--completed');
    expect(completed.length).toBeGreaterThan(0);
    expect(completed[0].querySelector('button').getAttribute('aria-label')).toContain('completed');
  });

  it('should show connector--done for completed steps', () => {
    const { f } = mk({ activeStep: 2 });
    const done = f.nativeElement.querySelectorAll('.neu-stepper__connector--done');
    expect(done.length).toBeGreaterThan(0);
  });

  it('should show checkmark SVG for completed step', () => {
    const { f } = mk({ activeStep: 2 });
    const svg = f.nativeElement.querySelector('polyline');
    expect(svg).toBeTruthy();
  });

  // ── goTo ──────────────────────────────────────────────────────────────────

  it('clicking a step button should emit stepChange', () => {
    const { f, comp } = mk();
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    const btns = f.nativeElement.querySelectorAll('.neu-stepper__step-btn');
    btns[1].click();
    expect(emitted).toEqual([1]);
  });

  it('clicking a disabled step should NOT emit', () => {
    const steps: NeuStepperStep[] = [
      { label: 'Paso 1' },
      { label: 'Paso 2', disabled: true },
      { label: 'Paso 3' },
    ];
    const { f, comp } = mk({ steps });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    const btns = f.nativeElement.querySelectorAll('.neu-stepper__step-btn');
    btns[1].click();
    expect(emitted.length).toBe(0);
  });

  it('disabled step button has disabled attribute', () => {
    const steps: NeuStepperStep[] = [{ label: 'Paso 1' }, { label: 'Paso 2', disabled: true }];
    const { f } = mk({ steps });
    const btns: NodeListOf<HTMLButtonElement> =
      f.nativeElement.querySelectorAll('.neu-stepper__step-btn');
    expect(btns[1].disabled).toBe(true);
  });

  // ── linear mode ───────────────────────────────────────────────────────────

  it('linear=true prevents jumping ahead more than 1 step if current not completed', () => {
    const { comp } = mk({ linear: true, activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    comp.goTo(2); // skip step 1 — blocked
    expect(emitted.length).toBe(0);
  });

  it('linear=true allows going to next step (i = activeStep + 1)', () => {
    const { comp } = mk({ linear: true, activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    comp.goTo(1);
    expect(emitted).toEqual([1]);
  });

  // ── next() ────────────────────────────────────────────────────────────────

  it('next() proposes the next index and completion follows the controlled activeStep', () => {
    const { f, comp } = mk({ activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    comp.next();
    expect(emitted).toEqual([1]);
    expect(comp.isCompleted(0)).toBe(false);

    f.componentRef.setInput('activeStep', 1);
    f.detectChanges();
    expect(comp.isCompleted(0)).toBe(true);
  });

  it('next() on last step does not emit', () => {
    const { comp } = mk({ activeStep: 2 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    comp.next();
    expect(emitted.length).toBe(0);
  });

  // ── prev() ────────────────────────────────────────────────────────────────

  it('prev() emits previous index', () => {
    const { comp } = mk({ activeStep: 2 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    comp.prev();
    expect(emitted).toEqual([1]);
  });

  it('clears transient completion when the controlled step moves backwards', () => {
    const { f, comp } = mk({ activeStep: 1 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));

    comp.next();
    f.componentRef.setInput('activeStep', emitted.at(-1));
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.neu-stepper__step--completed')).toHaveLength(2);

    comp.prev();
    f.componentRef.setInput('activeStep', emitted.at(-1));
    f.detectChanges();

    const renderedSteps = f.nativeElement.querySelectorAll('.neu-stepper__step');
    expect(renderedSteps[0].classList).toContain('neu-stepper__step--completed');
    expect(renderedSteps[1].classList).toContain('neu-stepper__step--active');
    expect(renderedSteps[1].classList).not.toContain('neu-stepper__step--completed');
    expect(renderedSteps[2].classList).not.toContain('neu-stepper__step--completed');
  });

  it('prev() on first step does not emit', () => {
    const { comp } = mk({ activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((v: number) => emitted.push(v));
    comp.prev();
    expect(emitted.length).toBe(0);
  });

  // ── isCompleted ───────────────────────────────────────────────────────────

  it('isCompleted returns true for step with completed=true', () => {
    const steps: NeuStepperStep[] = [{ label: 'Paso 1', completed: true }, { label: 'Paso 2' }];
    const { comp } = mk({ steps, activeStep: 0 });
    expect(comp.isCompleted(0)).toBe(true);
  });

  it('isCompleted returns false for step not completed and not before activeStep', () => {
    const { comp } = mk({ activeStep: 0 });
    expect(comp.isCompleted(1)).toBe(false);
    expect(comp.isCompleted(2)).toBe(false);
  });

  it('next() advances step and emits stepChange', () => {
    const { comp } = mk({ activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((s: number) => emitted.push(s));
    comp.next();
    expect(emitted).toContain(1);
  });

  it('prev() goes back one step and emits stepChange', () => {
    const { comp } = mk({ activeStep: 1 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((s: number) => emitted.push(s));
    comp.prev();
    expect(emitted).toContain(0);
  });

  it('prev() on first step should not go below 0', () => {
    const { comp } = mk({ activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((s: number) => emitted.push(s));
    comp.prev();
    // stepChange should NOT have been emitted (already at first step)
    expect(emitted.length).toBe(0);
  });

  it('goTo() navigates to a specific step', () => {
    const { comp } = mk({ activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((s: number) => emitted.push(s));
    comp.goTo(2);
    expect(emitted).toContain(2);
  });

  it('goTo() should not emit when the target step is disabled', () => {
    const steps: NeuStepperStep[] = [
      { label: 'Paso 1' },
      { label: 'Paso 2', disabled: true },
      { label: 'Paso 3' },
    ];
    const { comp } = mk({ steps, activeStep: 0 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((s: number) => emitted.push(s));

    comp.goTo(1);

    expect(emitted).toEqual([]);
  });

  it('should react to matchMedia changes and unregister the listener on destroy', () => {
    const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    let changeHandler: ((event: MediaQueryListEvent) => void) | undefined;

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        media: '(max-width: 767px)',
        onchange: null,
        addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
          addEventListener();
          changeHandler = listener;
        },
        removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
          removeEventListener();
          expect(listener).toBe(changeHandler);
        },
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      const f = TestBed.createComponent(NeuStepperComponent);
      f.componentRef.setInput('steps', STEPS);
      f.detectChanges();

      expect(f.componentInstance.isCompact()).toBe(true);
      expect(addEventListener).toHaveBeenCalledTimes(1);

      changeHandler?.({ matches: false } as MediaQueryListEvent);
      expect(f.componentInstance.isCompact()).toBe(false);

      f.destroy();
      expect(removeEventListener).toHaveBeenCalledTimes(1);
    } finally {
      if (originalMatchMedia) Object.defineProperty(window, 'matchMedia', originalMatchMedia);
      else Reflect.deleteProperty(window, 'matchMedia');
    }
  });

  it('next() on last step should not exceed steps length', () => {
    const { comp } = mk({ activeStep: 2 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((s: number) => emitted.push(s));
    comp.next();
    // stepChange not emitted when already on last step (index 2 = last of 3 steps)
    expect(emitted.length).toBe(0);
  });

  it('next and prev propose from applied state without writing it', () => {
    const { comp } = mk({ activeStep: 1 });
    const emitted: number[] = [];
    comp.stepChange.subscribe((value: number) => emitted.push(value));
    comp.next();
    expect(emitted).toEqual([2]);
    expect(comp.activeStep()).toBe(1);
    comp.prev();
    expect(emitted).toEqual([2, 0]);
  });

  it('imperative navigation rejects disabled and out-of-range targets', () => {
    const { comp } = mk({ steps: [{ label: 'One' }, { label: 'Two', disabled: true }] });
    const emitted: number[] = [];
    comp.stepChange.subscribe((value: number) => emitted.push(value));
    comp.next();
    comp.goTo(-1);
    comp.goTo(5);
    expect(emitted).toEqual([]);
  });
});
