import { Component, PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { replaceGlobalProperty } from '../testing/global-property-test.util';
import { NeuScrollTopComponent, NeuScrollTopIconDirective } from './neu-scroll-top.component';

@Component({ imports: [NeuScrollTopComponent], template: '<div><neu-scroll-top [target]="target" [threshold]="threshold" /></div>' })
class HostComponent {
  target: 'window' | 'parent' = 'window';
  threshold = 100;
}

describe('NeuScrollTopComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('remains out of the tab order until the threshold is crossed', () => {
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(fixture.debugElement.query((node) => node.componentInstance instanceof NeuScrollTopComponent)
      .componentInstance.iconTemplate).toBeUndefined();
  });

  it('updates visibility at the strict threshold boundary for a parent target', async () => {
    const local = TestBed.createComponent(HostComponent);
    local.componentInstance.target = 'parent';
    local.detectChanges();
    await local.whenStable();
    const parent = local.nativeElement.querySelector('div') as HTMLElement;
    Object.defineProperty(parent, 'scrollTop', { configurable: true, value: 100 });
    parent.dispatchEvent(new Event('scroll'));
    local.detectChanges();
    expect(local.nativeElement.querySelector('button')).toBeNull();
    Object.defineProperty(parent, 'scrollTop', { configurable: true, value: 101 });
    parent.dispatchEvent(new Event('scroll'));
    local.detectChanges();
    expect(local.nativeElement.querySelector('button')).toBeTruthy();
  });

  it('scrolls the resolved parent target with the selected behavior', async () => {
    const local = TestBed.createComponent(HostComponent);
    local.componentInstance.target = 'parent';
    local.detectChanges();
    await local.whenStable();
    const parent = local.nativeElement.querySelector('div') as HTMLElement;
    const scrollTo = vi.fn();
    Object.defineProperty(parent, 'scrollTo', { configurable: true, value: scrollTo });
    Object.defineProperty(parent, 'scrollTop', { configurable: true, value: 101 });
    parent.dispatchEvent(new Event('scroll'));
    local.detectChanges();
    (local.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('returns keyboard focus to the main landmark for a window target and honors a custom icon', async () => {
    const local = TestBed.createComponent(NeuScrollTopComponent);
    const main = document.createElement('main');
    document.body.prepend(main);
    const restoreScroll = replaceGlobalProperty(window, 'scrollY', 120);
    const restoreScrollTo = replaceGlobalProperty(window, 'scrollTo', vi.fn());
    try {
      local.componentRef.setInput('icon', 'chevron-left');
      local.componentRef.setInput('threshold', 100);
      local.detectChanges();
      await local.whenStable();
      window.dispatchEvent(new Event('scroll'));
      local.detectChanges();
      const button: HTMLButtonElement = local.nativeElement.querySelector('button');
      button.focus();
      button.click();
      expect(document.activeElement).toBe(main);
      expect(main.hasAttribute('tabindex')).toBe(false);
    } finally {
      local.destroy();
      restoreScroll();
      restoreScrollTo();
      main.remove();
    }
  });

  it.each([null, '3'])('returns keyboard focus to the parent and preserves its tabindex (%s)', async (tabindex) => {
    const local = TestBed.createComponent(HostComponent);
    local.componentInstance.target = 'parent';
    local.detectChanges();
    await local.whenStable();
    const parent = local.nativeElement.querySelector('div') as HTMLElement;
    if (tabindex !== null) parent.setAttribute('tabindex', tabindex);
    Object.defineProperty(parent, 'scrollTo', { configurable: true, value: vi.fn() });
    Object.defineProperty(parent, 'scrollTop', { configurable: true, value: 101 });
    parent.dispatchEvent(new Event('scroll'));
    local.detectChanges();
    const button = local.nativeElement.querySelector('button') as HTMLButtonElement;
    button.focus();
    button.click();
    expect(document.activeElement).toBe(parent);
    expect(parent.getAttribute('tabindex')).toBe(tabindex);
  });

  it('honors reduced-motion preferences when scrolling', async () => {
    const initialMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    const local = TestBed.createComponent(HostComponent);
    local.componentInstance.target = 'parent';
    local.detectChanges();
    await local.whenStable();
    const parent = local.nativeElement.querySelector('div') as HTMLElement;
    const scrollTo = vi.fn();
    Object.defineProperty(parent, 'scrollTo', { configurable: true, value: scrollTo });
    Object.defineProperty(parent, 'scrollTop', { configurable: true, value: 101 });
    const media = vi.fn(() => ({ matches: true }));
    const restoreMatchMedia = replaceGlobalProperty(
      window,
      'matchMedia',
      media as unknown as typeof window.matchMedia,
    );
    try {
      parent.dispatchEvent(new Event('scroll'));
      local.detectChanges();

      (local.nativeElement.querySelector('button') as HTMLButtonElement).click();
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    } finally {
      restoreMatchMedia();
      expect(Object.getOwnPropertyDescriptor(window, 'matchMedia')).toEqual(
        initialMatchMediaDescriptor,
      );
    }
  });

  it('supports a projected icon template without changing its native button label', () => {
    @Component({
      imports: [NeuScrollTopComponent, NeuScrollTopIconDirective],
      template: '<div><neu-scroll-top target="parent" [threshold]="0"><ng-template neuScrollTopIcon><span data-test-icon>up</span></ng-template></neu-scroll-top></div>',
    })
    class TemplateHost {}

    const local = TestBed.createComponent(TemplateHost);
    local.detectChanges();
    const parent = local.nativeElement.querySelector('div') as HTMLElement;
    Object.defineProperty(parent, 'scrollTop', { configurable: true, value: 1 });
    parent.dispatchEvent(new Event('scroll'));
    local.detectChanges();
    expect(local.nativeElement.querySelector('[data-test-icon]')).toBeTruthy();
    expect(local.nativeElement.querySelector('button')?.getAttribute('aria-label')).toBe('Scroll to top');
  });

  it('registers at most one parent scroll listener and removes it on destroy', async () => {
    @Component({
      imports: [NeuScrollTopComponent],
      template: '<div><neu-scroll-top target="parent" /></div>',
    })
    class ParentHost {}

    const local = TestBed.createComponent(ParentHost);
    const parent = local.nativeElement.querySelector('div') as HTMLElement;
    const add = vi.spyOn(parent, 'addEventListener');
    const remove = vi.spyOn(parent, 'removeEventListener');
    local.detectChanges();
    await local.whenStable();
    expect(add.mock.calls.filter(([event]) => event === 'scroll')).toHaveLength(1);
    local.destroy();
    expect(remove.mock.calls.filter(([event]) => event === 'scroll')).toHaveLength(1);
    add.mockRestore();
    remove.mockRestore();
  });

  it('keeps programmatic scrolling and rebinding inert on the server', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [NeuScrollTopComponent],
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    }).compileComponents();
    const local = TestBed.createComponent(NeuScrollTopComponent);
    local.detectChanges();
    const component = local.componentInstance as any;

    component.scrollToTop();
    component.rebind('window');

    expect(component.visible()).toBe(false);
  });
});
