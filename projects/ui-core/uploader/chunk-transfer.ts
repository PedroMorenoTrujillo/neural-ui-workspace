import { signal } from '@angular/core';
import type { NeuChunkTransport, NeuUploaderFileStatus } from './neu-uploader.types';

export class ChunkTransfer {
  private offset = 0;
  private controller?: AbortController;
  readonly state = signal<{ status: NeuUploaderFileStatus; progress: number }>({
    status: 'idle',
    progress: 0,
  });
  constructor(
    private readonly file: File,
    private readonly size: number,
    private readonly send: NeuChunkTransport,
    private readonly done: () => void,
  ) {}
  pause(): void {
    this.controller?.abort();
    this.controller = undefined;
    this.update('paused');
  }
  async resume(): Promise<void> {
    if (this.controller || this.state().status === 'success') return;
    const ctrl = (this.controller = new AbortController());
    this.update('uploading');
    try {
      do {
        const end = Math.min(this.file.size, this.offset + this.size);
        await this.send({
          file: this.file,
          offset: this.offset,
          data: this.file.slice(this.offset, end),
          last: end === this.file.size,
          signal: ctrl.signal,
        });
        if (ctrl.signal.aborted) return;
        this.offset = end;
        this.update('uploading');
      } while (this.offset < this.file.size);
    } catch {
      if (!ctrl.signal.aborted) {
        this.controller = undefined;
        this.update('error');
      }
      return;
    }
    this.controller = undefined;
    this.update('success');
    this.done();
  }
  private update(status: NeuUploaderFileStatus): void {
    this.state.set({
      status,
      progress:
        status === 'success'
          ? 100
          : Math.min(99, Math.floor((100 * this.offset) / Math.max(1, this.file.size))),
    });
  }
}
