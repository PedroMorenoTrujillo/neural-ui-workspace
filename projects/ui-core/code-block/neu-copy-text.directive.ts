import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Directive, inject, input, output, PLATFORM_ID } from '@angular/core';
import { writeClipboardText } from './neu-clipboard';

export type NeuCopyTextResult = 'copied' | 'failed';

@Directive({
  selector: 'button[neuCopyText]',
  host: { '(click)': 'copy()' },
})
export class NeuCopyTextDirective {
  readonly neuCopyText = input.required<string>();
  readonly neuCopyTextResult = output<NeuCopyTextResult>();

  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  private attempt = 0;

  protected async copy(): Promise<void> {
    if (!this.browser) return;
    const attempt = ++this.attempt;
    let result: NeuCopyTextResult = 'failed';
    try {
      const write = writeClipboardText(this.document, this.neuCopyText());
      if (write) {
        await write;
        result = 'copied';
      }
    } catch {
      // The application receives explicit failure feedback for denied writes.
    }
    if (!this.destroyRef.destroyed && attempt === this.attempt) this.neuCopyTextResult.emit(result);
  }
}
