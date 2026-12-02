import { ErrorHandler, Injectable, Injector, Signal, computed, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs/operators';

/**
 * NeuUrlStateService — El Sistema Nervioso de NeuralUI
 *
 * Sincroniza el estado de la UI con los QueryParams de la URL.
 * Completamente reactivo via Angular Signals.
 *
 * Uso:
 *   const urlState = inject(NeuUrlStateService);
 *   const page = urlState.getParam('page');  // Signal<string | null>
 *   urlState.setParam('menu', 'open');        // Actualiza ?menu=open
 *   urlState.patchParams({ page: '2', q: 'filter' }); // Actualiza múltiples
 */
@Injectable({ providedIn: 'root' })
export class NeuUrlStateService {
  private _revision = 0;
  private readonly _replaceParams = signal(false);
  private _pendingReplaceUrl = true;
  private _batchScheduled = false;
  private readonly _pendingParamsState = signal<Record<string, string | null>>({});
  private readonly _routerParams: Signal<Params>;

  /**
   * Signal con el mapa completo de queryParams actual.
   * Se actualiza automáticamente en cada NavigationEnd.
   */
  readonly params: Signal<Params>;

  constructor(
    private readonly injector: Injector,
    private readonly router: Router,
  ) {
    this._routerParams = toSignal(
      this.router.events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        startWith(null as null),
        map(() => this.router.parseUrl(this.router.url).queryParams as Params),
      ),
      {
        initialValue: this.router.parseUrl(this.router.url).queryParams as Params,
        injector: this.injector,
      },
    );

    this.params = computed(() => {
      const currentParams = this._replaceParams() ? {} : this._routerParams();
      const pendingParams = this._pendingParamsState();
      if (Object.keys(pendingParams).length === 0) {
        return currentParams;
      }

      const mergedParams: Params = { ...currentParams, ...pendingParams };
      for (const [key, value] of Object.entries(pendingParams)) {
        if (value === null) {
          delete mergedParams[key];
        }
      }

      return mergedParams;
    });
  }

  /**
   * Devuelve el primer valor del parámetro o null si está ausente.
   * Memorizar el resultado: no llamar en bucle pues crea un computed nuevo c/vez.
   *
   * @example
   *   readonly menu = this.urlState.getParam('menu');
   *   readonly menuOpen = computed(() => this.menu() === 'open');
   */
  getParam(key: string): Signal<string | null> {
    return computed(() => {
      const params = this.params();
      if (!Object.hasOwn(params, key)) return null;
      const value = params[key];
      return (Array.isArray(value) ? value[0] : value) ?? null;
    });
  }

  /**
   * Establece un único queryParam en la URL.
   *
   * @param key       Nombre del parámetro
   * @param value     Valor. Pasar `null` para eliminarlo de la URL.
   * @param replaceUrl Si true (default) usa replaceState — no ensucia el historial.
   *                   Pasar false para acciones que el usuario debe poder deshacer con Atrás.
   */
  setParam(key: string, value: string | null, replaceUrl = true): void {
    ++this._revision;
    this._pendingParamsState.update(params => ({ ...params, [key]: value }));
    this._pendingReplaceUrl = this._pendingReplaceUrl && replaceUrl;
    this._schedulePendingNavigation();
  }

  private _schedulePendingNavigation(): void {
    if (this._batchScheduled) {
      return;
    }

    this._batchScheduled = true;
    queueMicrotask(() => {
      if (this._batchScheduled) this._navigate();
    });
  }

  private _navigate(): void {
    const revision = ++this._revision;
    this._batchScheduled = false;
    const settle = () => {
      if (revision !== this._revision) return;
      this._pendingParamsState.set({});
      this._replaceParams.set(false);
      this._pendingReplaceUrl = true;
    };
    void this.router.navigate([], {
      queryParams: this._pendingParamsState(),
      queryParamsHandling: this._replaceParams() ? 'replace' : 'merge',
      preserveFragment: true,
      replaceUrl: this._pendingReplaceUrl,
    }).then(settle, error => {
      settle();
      this.injector.get(ErrorHandler).handleError(error);
    });
  }

  /**
   * Actualiza múltiples queryParams en una sola navegación.
   *
   * @example
   *   urlState.patchParams({ page: '1', q: 'Angular' });
   */
  patchParams(params: Record<string, string | null>, replaceUrl = true): void {
    this._pendingParamsState.update(current => ({ ...current, ...params }));
    this._pendingReplaceUrl &&= replaceUrl;
    this._navigate();
  }

  /**
   * Elimina todos los queryParams de la URL de una vez.
   */
  clearParams(replaceUrl = true): void {
    this._pendingParamsState.set({});
    this._replaceParams.set(true);
    this._pendingReplaceUrl = replaceUrl;
    this._navigate();
  }
}
