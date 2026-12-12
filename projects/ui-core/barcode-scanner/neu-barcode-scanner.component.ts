import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NeuUploaderComponent } from '@neural-ui/core/uploader';

export interface NeuBarcodeResult {
  readonly text: string;
  readonly format: string;
}

@Component({
  selector: 'neu-barcode-scanner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NeuButtonComponent, NeuUploaderComponent],
  template: `
    <video
      #video
      muted
      playsinline
      [hidden]="!active()"
      [attr.aria-label]="es ? 'Cámara' : 'Camera'"
    ></video>
    @if (active()) {
      <button type="button" neu-button variant="outline" (click)="stop()">
        {{ es ? 'Detener cámara' : 'Stop camera' }}
      </button>
    } @else {
      <button type="button" neu-button (click)="start()">
        {{ es ? 'Abrir cámara' : 'Open camera' }}
      </button>
    }
    @if (allowImage()) {
      <neu-uploader
        accept="image/png,image/jpeg,image/webp"
        [multiple]="false"
        [showProgress]="false"
        [label]="es ? 'Leer desde una imagen' : 'Scan an image'"
        [chooseLabel]="es ? 'Elegir imagen' : 'Choose image'"
        [placeholder]="es ? 'Arrastra una imagen o selecciónala.' : 'Drop or select an image.'"
        [clearLabel]="es ? 'Borrar' : 'Clear'"
        [removeAriaLabel]="es ? 'Quitar imagen' : 'Remove image'"
        [acceptedTypesLabel]="es ? 'Formatos' : 'Formats'"
        [fileCountSingularLabel]="es ? 'archivo' : 'file'"
        [listAriaLabel]="es ? 'Imágenes' : 'Images'"
        [dropzoneLabel]="es ? 'Imagen del código' : 'Code image'"
        [invalidTypeMessage]="es ? 'Formato no admitido.' : 'Unsupported format.'"
        (valueChange)="scanFile($event[0])"
        (filesRejected)="fail($event[0].message)"
      />
    }
    @if (error()) {
      <span role="alert">{{ error() }}</span>
    }
    <span role="status">{{
      result()?.text || (active() ? (es ? 'Enfoca el código' : 'Point at a code') : '')
    }}</span>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--neu-space-4);
      overflow-wrap: anywhere;
    }
    video {
      inline-size: 100%;
      max-block-size: 20rem;
      object-fit: contain;
    }
    button {
      justify-self: start;
    }
  `,
})
export class NeuBarcodeScannerComponent {
  protected readonly es = inject(NEURAL_LOCALE).toLowerCase().startsWith('es');
  readonly allowImage = input(true);
  readonly scanned = output<NeuBarcodeResult>();
  readonly scanError = output<string>();
  protected readonly active = signal(false);
  protected readonly result = signal<NeuBarcodeResult | null>(null);
  protected readonly error = signal('');
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private stream?: MediaStream;
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }
  stop(): void {
    this.generation++;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    const video = this.video()?.nativeElement;
    if (video) video.srcObject = null;
    this.active.set(false);
  }
  private reset(): number {
    this.stop();
    this.error.set('');
    this.result.set(null);
    return this.generation;
  }
  async start(): Promise<void> {
    const id = this.reset();
    this.active.set(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (id !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const video = this.video()!.nativeElement;
      video.srcObject = stream;
      await video.play();
      if (id === this.generation) await this.readFrame(video, id);
    } catch {
      if (id === this.generation)
        this.fail(
          this.es
            ? 'Cámara no disponible. Revisa los permisos.'
            : 'Camera unavailable. Check permissions.',
        );
    }
  }
  protected async scanFile(file?: File): Promise<void> {
    const id = this.reset();
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      try {
        if (id === this.generation) await this.readFrame(bitmap, id);
      } finally {
        bitmap.close();
      }
    } catch {
      if (id === this.generation)
        this.fail(this.es ? 'No se pudo leer la imagen.' : 'Could not read the image.');
    }
  }
  protected fail(message: string): void {
    this.stop();
    this.result.set(null);
    this.error.set(message);
    this.scanError.emit(message);
  }
  private async readFrame(frame: ImageBitmap | HTMLVideoElement, id: number): Promise<void> {
    const camera = frame instanceof HTMLVideoElement;
    let decoding = false;
    try {
      const z = await import('@zxing/library');
      if (id !== this.generation) return;
      const w = camera ? frame.videoWidth : frame.width;
      const h = camera ? frame.videoHeight : frame.height;
      const scale = Math.min(1, 1280 / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw Error();
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const pixels = new Uint8ClampedArray(canvas.width * canvas.height);
      for (let i = 0; i < pixels.length; i++)
        pixels[i] = (data[i * 4] + data[i * 4 + 1] * 2 + data[i * 4 + 2]) >> 2;
      const bitmap = new z.BinaryBitmap(
        new z.HybridBinarizer(new z.RGBLuminanceSource(pixels, canvas.width, canvas.height)),
      );
      decoding = true;
      const hit = new z.MultiFormatReader().decode(bitmap);
      const result = { text: hit.getText(), format: z.BarcodeFormat[hit.getBarcodeFormat()] };
      this.stop();
      this.result.set(result);
      this.scanned.emit(result);
    } catch {
      if (id !== this.generation) return;
      if (camera && decoding && this.stream?.active) {
        this.timer = setTimeout(() => void this.readFrame(frame, id), 300);
      } else this.fail(this.es ? 'No se encontró un código legible.' : 'No readable code found.');
    }
  }
}
