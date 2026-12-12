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
    <div class="frame" [class.streaming]="active()">
      <video
        #video
        muted
        playsinline
        [hidden]="!active()"
        [attr.aria-label]="es ? 'Cámara' : 'Camera'"
      ></video>
      @if (!active()) {
        <div class="symbol">
          <svg
            width="46"
            height="46"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M7 9v6m3-6v6m4-6v6m3-6v6" />
          </svg>
        </div>
      }
      <div role="status">
        @if (result(); as scan) {
          <strong>{{ scan.text }}</strong
          ><span>{{ scan.format }}</span>
        } @else if (active()) {
          {{ es ? 'Enfoca el código' : 'Point at a code' }}
        } @else {
          <strong>{{ es ? 'Escanea un código' : 'Scan a code' }}</strong>
          <span>{{
            allowImage()
              ? es
                ? 'Usa la cámara o elige una imagen con un código QR o de barras.'
                : 'Use the camera or choose an image of a QR code or barcode.'
              : es
                ? 'Activa la cámara y centra el código en el visor.'
                : 'Open the camera and center the code in the frame.'
          }}</span>
        }
      </div>
      <div class="sources">
        @if (active()) {
          <button
            neu-button
            size="sm"
            tone="neutral"
            type="button"
            variant="outline"
            (click)="stop()"
          >
            {{ es ? 'Detener cámara' : 'Stop camera' }}
          </button>
        } @else {
          <button
            neu-button
            size="sm"
            type="button"
            [variant]="allowImage() ? 'outline' : 'solid'"
            (click)="start()"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M3 7h4l2-3h6l2 3h4v13H3zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" />
            </svg>
            {{ es ? 'Abrir cámara' : 'Open camera' }}
          </button>
        }
        @if (allowImage()) {
          <neu-uploader
            accept=".png,.jpeg,.jpg,.webp"
            [multiple]="false"
            [dropzone]="false"
            [showPickerText]="true"
            [showProgress]="false"
            #picker
            [chooseLabel]="es ? 'Elegir imagen' : 'Choose image'"
            [removeAriaLabel]="es ? 'Quitar imagen' : 'Remove image'"
            [invalidTypeMessage]="
              es ? 'Elige una imagen PNG, JPEG o WebP.' : 'Choose a PNG, JPEG or WebP image.'
            "
            (filesSelected)="scanFile($event[0]); picker.clearFiles()"
            (filesRejected)="fail($event[0].message)"
          />
        }
      </div>
      @if (error()) {
        <span role="alert">{{ error() }}</span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
      container-type: inline-size;
    }
    .frame {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      gap: var(--neu-space-4);
      text-align: center;
      overflow-wrap: anywhere;
      padding: clamp(1rem, 5cqi, 2rem);
      background: color-mix(in srgb, var(--neu-primary) 4%, transparent);
      border: 1px dashed color-mix(in srgb, var(--neu-primary) 30%, var(--neu-border));
      border-radius: var(--neu-radius-md);
    }
    .symbol {
      display: flex;
      color: var(--neu-primary);
    }
    [role='status'] {
      display: grid;
      gap: 0.5rem;
      max-inline-size: 40ch;
    }
    strong {
      font-size: 1.125rem;
    }
    span {
      font-size: 0.875rem;
      line-height: 1.55;
    }
    video {
      inline-size: min(100%, 26rem);
      max-block-size: 45vh;
      object-fit: contain;
      background: #101822;
      border-radius: var(--neu-radius-md);
    }
    .sources {
      display: flex;
      align-items: start;
      gap: 0.75rem;
      justify-content: center;
      flex-wrap: wrap;
      min-inline-size: 0;
      max-inline-size: 100%;
    }
    neu-uploader {
      max-inline-size: 100%;
      min-inline-size: 0;
    }
    [role='alert'] {
      color: var(--neu-error);
    }
    @container (max-width:25rem) {
      .sources {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
      }
      .sources > button {
        inline-size: 100%;
      }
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
