import { DOCUMENT } from '@angular/common';
import {
  afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef,
  inject, Injector, input, viewChild,
} from '@angular/core';

export interface NeuFormSummaryError {
  readonly controlId: string;
  readonly message: string;
  /** Reveal a hidden control. Return a promise if revealing it requires asynchronous work. */
  readonly reveal?: () => void | Promise<void>;
}

@Component({
  selector: 'neu-form-error-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (errors().length) {
      <section #summary tabindex="-1" [attr.aria-label]="title()">
        <p><strong>{{ title() }}</strong></p>
        <ul>
          @for (error of errors(); track $index) {
            <li><a [attr.href]="fragment(error.controlId)" (click)="follow($event, error)">{{ error.message }}</a></li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    section { border: 1px solid currentColor; border-radius: var(--neu-radius-md, .5rem); padding: 1rem; }
    p { margin-block: 0 .5rem; }
    ul { margin-block: 0; padding-inline-start: 1.25rem; }
    li + li { margin-block-start: .25rem; }
    a { color: inherit; text-underline-offset: .15em; }
  `,
})
export class NeuFormErrorSummaryComponent {
  readonly errors = input<readonly NeuFormSummaryError[]>([]);
  readonly title = input('There is a problem');

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly summary = viewChild<ElementRef<HTMLElement>>('summary');
  private navigation = 0;

  /** Call after an invalid submit, once the application has assigned its errors. */
  focus(): void {
    afterNextRender({ write: () => this.summary()?.nativeElement.focus() }, { injector: this.injector });
  }

  protected fragment(id: string): string {
    const hash = '#' + encodeURIComponent(id);
    const href = this.document.location?.href;
    return href ? href.split('#', 1)[0] + hash : hash;
  }

  protected async follow(event: MouseEvent, error: NeuFormSummaryError): Promise<void> {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const navigation = ++this.navigation;
    if (!error.reveal) {
      this.document.getElementById(error.controlId)?.focus();
      return;
    }
    try {
      await error.reveal();
    } catch {
      return;
    }
    if (this.destroyRef.destroyed || !this.isActiveError(navigation, error.controlId)) return;
    const target = this.document.getElementById(error.controlId);
    if (target) {
      target.focus();
      // A render can still be pending when a synchronous reveal changes a signal.
      if (this.document.activeElement === target) return;
    }
    afterNextRender({
      write: () => {
        if (this.isActiveError(navigation, error.controlId)) this.document.getElementById(error.controlId)?.focus();
      },
    }, { injector: this.injector });
  }

  private isActiveError(navigation: number, controlId: string): boolean {
    return navigation === this.navigation && this.errors().some(error => error.controlId === controlId);
  }
}
