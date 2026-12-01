import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NeuCopyTextDirective, type NeuCopyTextResult } from './neu-copy-text.directive';

@Component({
  imports: [NeuCopyTextDirective],
  template: '<button [neuCopyText]="text" (neuCopyTextResult)="result.set($event)">Copy</button>',
})
class CopyExample {
  readonly text = 'Pedido 1042';
  readonly result = signal<NeuCopyTextResult | null>(null);
}

describe('NeuCopyTextDirective', () => {
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  afterEach(() => {
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    else Reflect.deleteProperty(navigator, 'clipboard');
  });
  it.each(['copied', 'failed'] as const)('reports %s and keeps focus', async (result) => {
    const writeText = result === 'copied' ? vi.fn().mockResolvedValue(undefined) : vi.fn().mockRejectedValue(new Error('Denied'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const fixture = TestBed.createComponent(CopyExample);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.focus();
    button.click();
    await vi.waitFor(() => expect(fixture.componentInstance.result()).toBe(result));
    expect(writeText).toHaveBeenCalledWith('Pedido 1042');
    expect(document.activeElement).toBe(button);
  });
});
