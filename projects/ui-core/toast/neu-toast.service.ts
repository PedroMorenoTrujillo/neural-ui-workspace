import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, ErrorHandler, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { NeuIdGenerator } from '@neural-ui/core/internal';
import { NeuToastItem, NeuToastOptions, NeuToastPosition } from './neu-toast.types';

interface ToastTimer {
  remaining: number;
  startedAt: number;
  handle?: ReturnType<typeof setTimeout>;
}

/**
 * NeuralUI Toast Service
 *
 * Lanza notificaciones flotantes desde cualquier punto de la app.
 * Requiere que `<neu-toast-container>` esté presente en la raíz del app.
 *
 * Uso:
 *   const toast = inject(NeuToastService);
 *   toast.success('Guardado correctamente');
 *   toast.error('Ha ocurrido un error', { title: 'Error', duration: 8000 });
 */
@Injectable({ providedIn: 'root' })
export class NeuToastService {
  private readonly ids = inject(NeuIdGenerator);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly errorHandler = inject(ErrorHandler);
  /** Lista reactiva de toasts activos / Reactive list of active toasts */
  readonly toasts = signal<NeuToastItem[]>([]);

  /** Posición del contenedor de toasts / Toast container position */
  readonly position = signal<NeuToastPosition>('top-right');

  private readonly timers = new Map<string, ToastTimer>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  setPosition(position: NeuToastPosition): void {
    this.position.set(position);
  }

  show(options: NeuToastOptions): string {
    const id = this.ids.getId('neu-toast-');
    const duration = options.duration ?? (options.action ? 0 : 4000);

    const item: NeuToastItem = {
      id,
      message: options.message,
      title: options.title ?? '',
      tone: options.tone ?? 'info',
      duration,
      ...(options.action ? { action: options.action } : {}),
    };

    this.toasts.update((list) => [...list, item]);

    if (this.isBrowser && duration > 0) {
      this.timers.set(id, { remaining: duration, startedAt: 0 });
      this.resume(id);
    }

    return id;
  }

  success(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'success' });
  }

  error(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'danger' });
  }

  info(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'info' });
  }

  warning(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'warning' });
  }

  dismiss(id: string): void {
    clearTimeout(this.timers.get(id)?.handle);
    this.timers.delete(id);
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer.handle);
    }
    this.timers.clear();
    this.toasts.set([]);
  }

  /** Pause an active auto-dismiss timer while a toast control has focus. */
  pause(id: string): void {
    const timer = this.timers.get(id);
    if (timer?.handle === undefined) return;
    clearTimeout(timer.handle);
    timer.handle = undefined;
    timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
  }

  /** Resume the remaining display time when focus leaves the toast. */
  resume(id: string): void {
    const timer = this.timers.get(id);
    if (!timer || timer.handle !== undefined) return;
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => this.dismiss(id), timer.remaining);
  }

  /** Dismiss the toast and invoke its action once. */
  activateAction(id: string): void {
    const action = this.toasts().find((toast) => toast.id === id)?.action;
    if (!action) return;
    this.dismiss(id);
    try {
      void Promise.resolve(action.onAction()).catch((error: unknown) => this.errorHandler.handleError(error));
    } catch (error) {
      this.errorHandler.handleError(error);
    }
  }
}
