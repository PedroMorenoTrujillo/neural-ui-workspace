import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { provideNeuralIcons } from '@neural-icons/angular';
import { iconWarning } from '@neural-icons/core/icons/warning';
import { iconCircleCheck } from '@neural-icons/core/icons/circle-check';
import { iconInfo } from '@neural-icons/core/icons/info';
import { iconX } from '@neural-icons/core/icons/x';
import { iconCircleX } from '@neural-icons/core/icons/circle-x';
import { NeuToastContainerComponent } from './neu-toast.component';
import { NeuToastService } from './neu-toast.service';
import { NeuToastTone } from './neu-toast.types';

describe('NeuToastContainerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: NEURAL_LOCALE, useValue: 'es-ES' },
        provideNeuralIcons(iconCircleCheck, iconCircleX, iconWarning, iconInfo, iconX),
      ],
    }).compileComponents();
    // Limpia toasts entre tests / Clear toasts between tests
    TestBed.inject(NeuToastService).clear();
  });

  function setup() {
    const service = TestBed.inject(NeuToastService);
    const f = TestBed.createComponent(NeuToastContainerComponent);
    f.detectChanges();
    return { f, service };
  }

  it('should create the component', () => {
    const { f } = setup();
    expect(f.componentInstance).toBeTruthy();
  });

  it('should render no toasts initially', () => {
    const { f } = setup();
    expect(f.nativeElement.querySelectorAll('.neu-toast').length).toBe(0);
  });

  it('should render a toast when service.show() is called', () => {
    const { f, service } = setup();
    service.show({ message: 'Hola', tone: 'info', duration: 0 });
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.neu-toast').length).toBe(1);
  });

  it('should apply the type class to the toast element', () => {
    const { f, service } = setup();
    service.show({ message: 'Error', tone: 'danger', duration: 0 });
    f.detectChanges();
    const toast = f.nativeElement.querySelector('.neu-toast');
    expect(toast.classList).toContain('neu-toast--danger');
  });

  it('should render the toast message', () => {
    const { f, service } = setup();
    service.show({ message: 'Mensaje de prueba', tone: 'success', duration: 0 });
    f.detectChanges();
    const messageEl = f.nativeElement.querySelector('.neu-toast__message');
    expect(messageEl.textContent).toContain('Mensaje de prueba');
  });

  it('should render toast title when provided', () => {
    const { f, service } = setup();
    service.show({ message: 'Msg', title: 'Título del toast', tone: 'info', duration: 0 });
    f.detectChanges();
    const titleEl = f.nativeElement.querySelector('.neu-toast__title');
    expect(titleEl).not.toBeNull();
    expect(titleEl.textContent).toContain('Título del toast');
  });

  it('should NOT render title element when title is not provided', () => {
    const { f, service } = setup();
    service.show({ message: 'Sin título', tone: 'info', duration: 0 });
    f.detectChanges();
    expect(f.nativeElement.querySelector('.neu-toast__title')).toBeNull();
  });

  it('should call service.dismiss() when close button is clicked', () => {
    const { f, service } = setup();
    const id = service.show({ message: 'Para descartar', tone: 'warning', duration: 0 });
    f.detectChanges();
    const closeBtn: HTMLButtonElement = f.nativeElement.querySelector('.neu-toast__close');
    expect(closeBtn.type).toBe('button');
    expect(closeBtn.getAttribute('aria-label')).toBe('Cerrar');
    expect(closeBtn.querySelector('neu-icon-outlet')?.getAttribute('aria-hidden')).toBe('true');
    closeBtn.click();
    f.detectChanges();
    expect(service.toasts().find((t) => t.id === id)).toBeUndefined();
    expect(f.nativeElement.querySelectorAll('.neu-toast').length).toBe(0);
  });

  it('should avoid nesting a container live region around semantic toast items', () => {
    const { f } = setup();
    expect(f.nativeElement.getAttribute('aria-live')).toBeNull();
    expect(f.nativeElement.getAttribute('aria-atomic')).toBeNull();
  });

  it('should apply position class when service.setPosition() is called', () => {
    const { f, service } = setup();
    service.setPosition('bottom-left');
    f.detectChanges();
    expect(f.nativeElement.classList).toContain('neu-toast-container--bottom-left');
  });

  it('should apply top-right class for default position', () => {
    const { f, service } = setup();
    service.setPosition('top-right');
    f.detectChanges();
    expect(f.nativeElement.classList).toContain('neu-toast-container--top-right');
  });

  it('should render multiple toasts', () => {
    const { f, service } = setup();
    service.show({ message: 'Toast 1', tone: 'success', duration: 0 });
    service.show({ message: 'Toast 2', tone: 'danger', duration: 0 });
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.neu-toast').length).toBe(2);
  });

  it('error toast should have role="alert"', () => {
    const { f, service } = setup();
    service.show({ message: 'Error!', tone: 'danger', duration: 0 });
    f.detectChanges();
    const toast = f.nativeElement.querySelector('.neu-toast');
    expect(toast.getAttribute('role')).toBe('alert');
  });

  it('warning toast should have role="alert"', () => {
    const { f, service } = setup();
    service.show({ message: 'Aviso!', tone: 'warning', duration: 0 });
    f.detectChanges();
    const toast = f.nativeElement.querySelector('.neu-toast');
    expect(toast.getAttribute('role')).toBe('alert');
  });

  it('info toast should have role="status"', () => {
    const { f, service } = setup();
    service.show({ message: 'Info', tone: 'info', duration: 0 });
    f.detectChanges();
    const toast = f.nativeElement.querySelector('.neu-toast');
    expect(toast.getAttribute('role')).toBe('status');
  });

  it('success toast should have role="status"', () => {
    const { f, service } = setup();
    service.show({ message: 'Hecho', tone: 'success', duration: 0 });
    f.detectChanges();
    const toast = f.nativeElement.querySelector('.neu-toast');
    expect(toast.getAttribute('role')).toBe('status');
  });

  it('keeps the action outside the live message, invokes it and removes the toast', () => {
    const { f, service } = setup();
    const onAction = vi.fn();
    service.show({ message: 'Archivado', action: { label: 'Deshacer', onAction } });
    f.detectChanges();
    const button: HTMLButtonElement = f.nativeElement.querySelector('.neu-toast__action');
    expect(button.textContent?.trim()).toBe('Deshacer');
    expect(button.closest('[role="status"]')).toBeNull();
    expect(f.nativeElement.querySelector('.neu-toast__body [role="status"]')?.textContent).toContain('Archivado');
    button.click();
    f.detectChanges();
    expect(onAction).toHaveBeenCalledOnce();
    expect(f.nativeElement.querySelector('.neu-toast')).toBeNull();
  });

  it('pauses focus within the toast, resumes outside and restores the previous focus on dismissal', () => {
    const { f, service } = setup();
    const previous = document.createElement('button');
    document.body.append(previous);
    try {
      const id = service.show({ message: 'Archivado', duration: 1000, action: { label: 'Deshacer', onAction: vi.fn() } });
      f.detectChanges();
      const pause = vi.spyOn(service, 'pause');
      const resume = vi.spyOn(service, 'resume');
      const action: HTMLButtonElement = f.nativeElement.querySelector('.neu-toast__action');
      const close: HTMLButtonElement = f.nativeElement.querySelector('.neu-toast__close');
      action.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      expect(resume).toHaveBeenCalledWith(id);
      resume.mockClear();
      previous.focus();
      action.focus();
      close.focus();
      expect(pause).toHaveBeenCalledWith(id);
      expect(resume).not.toHaveBeenCalled();
      close.click();
      f.detectChanges();
      expect(document.activeElement).toBe(previous);
      expect(service.toasts()).toHaveLength(0);
    } finally {
      previous.remove();
    }
  });

  it('leaves focus where the action puts it', () => {
    const { f, service } = setup();
    const previous = document.createElement('button');
    const destination = document.createElement('button');
    document.body.append(previous, destination);
    try {
      service.show({ message: 'Archivado', action: { label: 'Deshacer', onAction: () => destination.focus() } });
      f.detectChanges();
      const action: HTMLButtonElement = f.nativeElement.querySelector('.neu-toast__action');
      previous.focus();
      action.focus();
      action.click();
      expect(document.activeElement).toBe(destination);
    } finally {
      previous.remove();
      destination.remove();
    }
  });

  it('getIcon() should return correct icons for all types', () => {
    const { f } = setup();
    const comp = f.componentInstance;
    const cases: [NeuToastTone, string][] = [
      ['success', 'status-success'],
      ['danger', 'status-error'],
      ['warning', 'status-warning'],
      ['info', 'status-info'],
    ];
    for (const [type, icon] of cases) {
      expect(comp.getIcon(type)).toBe(icon);
    }
  });

  it('should remove toast from list when service.dismiss() is called directly', () => {
    const { f, service } = setup();
    const id = service.show({ message: 'Directo', tone: 'success', duration: 0 });
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.neu-toast').length).toBe(1);
    service.dismiss(id);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.neu-toast').length).toBe(0);
  });
});
