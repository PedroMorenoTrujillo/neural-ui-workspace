import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
import { NeuSliderComponent } from '@neural-ui/core/slider';
import {
  cropAspectRatio,
  cropPosition,
  cropRect,
  exportSize,
  type CropRect,
  type ImageSize,
} from './neu-image-cropper.geometry';

interface ImageSource {
  readonly file: File;
  readonly url: string;
}

interface LoadedImage {
  readonly source: ImageSource;
  readonly element: HTMLImageElement;
  readonly size: ImageSize;
}

interface CropPosition {
  readonly horizontal: number;
  readonly vertical: number;
}

interface DragPosition {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly position: CropPosition;
  readonly horizontalScale: number;
  readonly verticalScale: number;
}

type CropError = 'unsupported' | 'tooLarge' | 'loadFailed' | 'exportFailed';

const CENTER: CropPosition = { horizontal: 50, vertical: 50 };
const MAX_FILE_BYTES = 32 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;

const EN = {
  empty: 'Choose an image to adjust the crop.',
  loading: 'Loading image…',
  preview: 'Crop preview',
  instructions: 'Drag the image or use the controls to adjust the crop.',
  zoom: 'Zoom',
  horizontal: 'Horizontal position',
  vertical: 'Vertical position',
  cancel: 'Cancel',
  apply: 'Apply crop',
  unsupported: 'Choose a raster image, such as JPEG, PNG or WebP.',
  tooLarge: 'Choose an image up to 32 MB and 40 megapixels.',
  loadFailed: 'The image could not be opened.',
  exportFailed: 'The cropped image could not be created.',
};

const ES: typeof EN = {
  empty: 'Elige una imagen para ajustar el recorte.',
  loading: 'Cargando imagen…',
  preview: 'Vista previa del recorte',
  instructions: 'Arrastra la imagen o utiliza los controles para ajustar el recorte.',
  zoom: 'Zoom',
  horizontal: 'Posición horizontal',
  vertical: 'Posición vertical',
  cancel: 'Cancelar',
  apply: 'Aplicar recorte',
  unsupported: 'Elige una imagen de mapa de bits, como JPEG, PNG o WebP.',
  tooLarge: 'Elige una imagen de hasta 32 MB y 40 megapíxeles.',
  loadFailed: 'No se pudo abrir la imagen.',
  exportFailed: 'No se pudo crear la imagen recortada.',
};

function axisDragScale(imageSize: number, cropSize: number, displaySize: number): number {
  const travel = imageSize - cropSize;
  return travel > 0 && displaySize > 0 ? 100 * cropSize / (travel * displaySize) : 0;
}

/** Adjusts a local raster image and emits the confirmed crop as a PNG Blob. */
@Component({
  selector: 'neu-image-cropper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NeuButtonComponent, NeuSliderComponent],
  templateUrl: './neu-image-cropper.component.html',
  styleUrl: './neu-image-cropper.component.css',
})
export class NeuImageCropperComponent {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  private readonly defaultLocale = inject(NEURAL_LOCALE);

  /** Local raster file to edit. A replacement file resets framing and zoom. */
  readonly file = input<File | null>(null);
  /** Frame width divided by height. Valid positive ratios are limited to the range 1/8 to 8. */
  readonly aspectRatio = input(1);
  readonly locale = input<string | undefined>(undefined);
  /** Confirmed PNG, scaled down only when an output dimension exceeds 2048 pixels. */
  readonly cropped = output<Blob>();
  readonly cancelRequested = output<void>();

  protected readonly messages = computed(() =>
    (this.locale() ?? this.defaultLocale).toLowerCase().startsWith('es') ? ES : EN,
  );
  protected readonly ratio = computed(() => cropAspectRatio(this.aspectRatio()));
  protected readonly source = signal<ImageSource | null>(null);
  protected readonly error = signal<CropError | null>(null);
  protected readonly exporting = signal(false);
  protected readonly position = signal<CropPosition>(CENTER);
  protected readonly zoom = signal(100);
  private readonly image = signal<LoadedImage | null>(null);
  private generation = 0;
  private drag: DragPosition | null = null;

  protected readonly geometry = computed(() => {
    const image = this.image();
    if (!image) return null;
    const { horizontal, vertical } = this.position();
    return {
      image,
      rect: cropRect(image.size, this.ratio(), this.zoom(), horizontal, vertical),
    };
  });
  protected readonly offset = computed(() => {
    const geometry = this.geometry();
    if (!geometry) return null;
    const { rect, image } = geometry;
    return `translate(${-100 * rect.x / image.size.width}%, ${-100 * rect.y / image.size.height}%)`;
  });

  constructor() {
    effect((onCleanup) => {
      const file = this.file();
      this.generation++;
      this.drag = null;
      this.image.set(null);
      this.source.set(null);
      this.error.set(null);
      this.exporting.set(false);
      this.position.set(CENTER);
      this.zoom.set(100);
      if (!this.browser || !file) return;
      if (file.type && (!file.type.startsWith('image/') || file.type === 'image/svg+xml')) {
        this.error.set('unsupported');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        this.error.set('tooLarge');
        return;
      }

      const urls = this.document.defaultView?.URL;
      if (!urls?.createObjectURL) {
        this.error.set('loadFailed');
        return;
      }
      try {
        const url = urls.createObjectURL(file);
        this.source.set({ file, url });
        onCleanup(() => urls.revokeObjectURL(url));
      } catch {
        this.error.set('loadFailed');
      }
    });
  }

  protected imageLoaded(element: HTMLImageElement, source: ImageSource): void {
    if (source !== this.source() || source.file !== this.file() || element.currentSrc !== source.url) return;
    const { naturalWidth: width, naturalHeight: height } = element;
    if (width < 1 || height < 1) {
      this.error.set('loadFailed');
      return;
    }
    if (width * height > MAX_IMAGE_PIXELS) {
      this.error.set('tooLarge');
      return;
    }
    this.image.set({ source, element, size: { width, height } });
  }

  protected imageFailed(element: HTMLImageElement, source: ImageSource): void {
    if (source === this.source() && source.file === this.file() && element.src === source.url) {
      this.error.set('loadFailed');
    }
  }

  protected setHorizontal(horizontal: number): void {
    this.position.update((position) => ({ ...position, horizontal: cropPosition(horizontal) }));
  }

  protected setVertical(vertical: number): void {
    this.position.update((position) => ({ ...position, vertical: cropPosition(vertical) }));
  }

  protected startDrag(event: PointerEvent, bounds: DOMRect, rect: CropRect, image: ImageSize): void {
    if (!event.isPrimary || event.button !== 0 || this.exporting()) return;
    this.drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      position: this.position(),
      horizontalScale: axisDragScale(image.width, rect.width, bounds.width),
      verticalScale: axisDragScale(image.height, rect.height, bounds.height),
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected moveDrag(event: PointerEvent): void {
    const drag = this.drag;
    if (drag?.pointerId !== event.pointerId || this.exporting()) return;
    this.position.set({
      horizontal: cropPosition(drag.position.horizontal - (event.clientX - drag.x) * drag.horizontalScale),
      vertical: cropPosition(drag.position.vertical - (event.clientY - drag.y) * drag.verticalScale),
    });
  }

  protected endDrag(event: PointerEvent): void {
    if (this.drag?.pointerId === event.pointerId) this.drag = null;
  }

  protected cancel(): void {
    this.generation++;
    this.drag = null;
    this.exporting.set(false);
    this.cancelRequested.emit();
  }

  protected apply(): void {
    const geometry = this.geometry();
    if (!geometry || this.exporting() || geometry.image.source.file !== this.file()) return;
    const { image, rect } = geometry;
    const operation = ++this.generation;
    const ratio = this.ratio();
    this.error.set(null);
    this.exporting.set(true);

    const complete = (blob: Blob | null) => {
      if (this.destroyRef.destroyed || this.generation !== operation) return;
      this.exporting.set(false);
      if (image.source.file !== this.file() || ratio !== this.ratio()) return;
      if (blob) this.cropped.emit(blob);
      else this.error.set('exportFailed');
    };

    try {
      const canvas = this.document.createElement('canvas');
      const size = exportSize(rect);
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) {
        complete(null);
        return;
      }
      context.imageSmoothingQuality = 'high';
      context.drawImage(image.element, rect.x, rect.y, rect.width, rect.height, 0, 0, size.width, size.height);
      canvas.toBlob(complete, 'image/png');
    } catch {
      complete(null);
    }
  }
}
