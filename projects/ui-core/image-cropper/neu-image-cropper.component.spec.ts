import { PLATFORM_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { NeuImageCropperComponent } from './neu-image-cropper.component';

function loadImage(fixture: ComponentFixture<NeuImageCropperComponent>, width = 600, height = 400) {
  const host: HTMLElement = fixture.nativeElement;
  const image = host.querySelector('img')!;
  Object.defineProperties(image, {
    currentSrc: { configurable: true, value: image.src },
    naturalWidth: { configurable: true, value: width },
    naturalHeight: { configurable: true, value: height },
  });
  image.dispatchEvent(new Event('load'));
  fixture.detectChanges();
  return image;
}

function buttons(fixture: ComponentFixture<NeuImageCropperComponent>) {
  const host: HTMLElement = fixture.nativeElement;
  return host.querySelectorAll('button');
}

function imageFile(name = 'photo.png') {
  return new File(['image'], name, { type: 'image/png' });
}

function createCropper(file = imageFile()) {
  const fixture = TestBed.createComponent(NeuImageCropperComponent);
  fixture.componentRef.setInput('file', file);
  fixture.detectChanges();
  return fixture;
}

function dragEvent(type: string, options: PointerEventInit = {}) {
  return new PointerEvent(type, {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: 100,
    clientY: 100,
    bubbles: true,
    ...options,
  });
}

function imageSliders(host: HTMLElement) {
  return Array.from(host.querySelectorAll<HTMLInputElement>('neu-slider input[type="range"]'));
}

function moveSlider(slider: HTMLInputElement, value: string) {
  slider.value = value;
  slider.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('NeuImageCropperComponent', () => {
  const createUrl = vi.fn(() => 'blob:https://example.test/image');
  const revokeUrl = vi.fn();
  let urlDescriptors: Record<string, PropertyDescriptor | undefined>;

  beforeEach(() => {
    urlDescriptors = Object.fromEntries(
      ['createObjectURL', 'revokeObjectURL'].map((name) => [name, Object.getOwnPropertyDescriptor(window.URL, name)]),
    );
    Object.defineProperties(window.URL, {
      createObjectURL: { configurable: true, value: createUrl },
      revokeObjectURL: { configurable: true, value: revokeUrl },
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    for (const [name, descriptor] of Object.entries(urlDescriptors)) {
      if (descriptor) Object.defineProperty(window.URL, name, descriptor);
      else Reflect.deleteProperty(window.URL, name);
    }
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('draws the expected source pixels and emits a PNG only after explicit confirmation', () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      { drawImage } as unknown as CanvasRenderingContext2D,
    );
    const blob = new Blob(['png'], { type: 'image/png' });
    let canvas: HTMLCanvasElement | undefined;
    const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      this: HTMLCanvasElement,
      callback: BlobCallback,
    ) {
      canvas = this;
      callback(blob);
    });

    const fixture = TestBed.createComponent(NeuImageCropperComponent);
    const cropped = vi.fn();
    fixture.componentInstance.cropped.subscribe(cropped);
    fixture.componentRef.setInput('file', new File(['image'], 'photo.png', { type: 'image/png' }));
    fixture.detectChanges();
    expect(buttons(fixture)[1].disabled).toBe(true);
    const image = loadImage(fixture);
    expect(encode).not.toHaveBeenCalled();

    buttons(fixture)[1].click();

    expect(drawImage).toHaveBeenCalledWith(image, 100, 0, 400, 400, 0, 0, 400, 400);
    expect(canvas).toMatchObject({ width: 400, height: 400 });
    expect(encode).toHaveBeenCalledWith(expect.any(Function), 'image/png');
    expect(cropped).toHaveBeenCalledExactlyOnceWith(blob);
  });

  it('ignores an in-flight export on cancel and releases each file URL', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D,
    );
    let encode: BlobCallback | undefined;
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => (encode = callback));
    createUrl.mockReturnValueOnce('blob:https://example.test/first').mockReturnValueOnce('blob:https://example.test/second');
    const fixture = TestBed.createComponent(NeuImageCropperComponent);
    const cropped = vi.fn();
    const cancelled = vi.fn();
    fixture.componentInstance.cropped.subscribe(cropped);
    fixture.componentInstance.cancelRequested.subscribe(cancelled);
    fixture.componentRef.setInput('file', new File(['1'], 'first.png', { type: 'image/png' }));
    fixture.detectChanges();
    loadImage(fixture);
    buttons(fixture)[1].click();
    buttons(fixture)[0].click();
    encode?.(new Blob(['old result'], { type: 'image/png' }));

    expect(cancelled).toHaveBeenCalledOnce();
    expect(cropped).not.toHaveBeenCalled();
    fixture.componentRef.setInput('file', new File(['2'], 'second.png', { type: 'image/png' }));
    fixture.detectChanges();
    expect(revokeUrl).toHaveBeenCalledExactlyOnceWith('blob:https://example.test/first');
    fixture.destroy();
    expect(revokeUrl.mock.calls).toEqual([
      ['blob:https://example.test/first'],
      ['blob:https://example.test/second'],
    ]);
  });

  it('announces invalid files in Spanish and keeps confirmation unavailable', () => {
    const fixture = TestBed.createComponent(NeuImageCropperComponent);
    fixture.componentRef.setInput('locale', 'es-ES');
    fixture.componentRef.setInput('file', new File(['text'], 'test.txt', { type: 'text/plain' }));
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Elige una imagen de mapa de bits');
    expect(buttons(fixture)[1].textContent?.trim()).toBe('Aplicar recorte');
    expect(buttons(fixture)[1].disabled).toBe(true);
    expect(createUrl).not.toHaveBeenCalled();
  });

  it('leaves image work to the browser when rendered on the server', () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    const fixture = createCropper();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('img')).toBeNull();
    expect(buttons(fixture)[1].disabled).toBe(true);
    expect(createUrl).not.toHaveBeenCalled();
  });

  it('rejects a large file before creating an object URL', () => {
    const file = imageFile('oversized.png');
    Object.defineProperty(file, 'size', { value: 32 * 1024 * 1024 + 1 });
    const fixture = createCropper(file);
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('32 MB');
    expect(createUrl).not.toHaveBeenCalled();
  });

  it('reports a load failure when object URLs are unavailable or creation fails', () => {
    createUrl.mockImplementationOnce(() => { throw new Error('Object URL error'); });
    const fixture = createCropper(imageFile('creation.png'));
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be opened');

    Reflect.defineProperty(window.URL, 'createObjectURL', { configurable: true, value: undefined });
    fixture.componentRef.setInput('file', imageFile('unsupported.png'));
    fixture.detectChanges();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be opened');
    expect(createUrl).toHaveBeenCalledOnce();
  });

  it.each([
    [0, 400, 'could not be opened'],
    [400, 0, 'could not be opened'],
    [8000, 5001, '40 megapixels'],
  ] as const)('rejects an invalid decoded size of %s by %s', (width, height, message) => {
    const fixture = createCropper();
    loadImage(fixture, width, height);
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect(host.querySelector('img')).toBeNull();
    expect(buttons(fixture)[1].disabled).toBe(true);
  });

  it('ignores stale load and error events and announces failure for the current image', () => {
    const fixture = createCropper();
    const host: HTMLElement = fixture.nativeElement;
    const image = host.querySelector('img')!;
    Object.defineProperty(image, 'currentSrc', { configurable: true, value: 'blob:https://example.test/stale' });
    image.dispatchEvent(new Event('load'));
    expect(host.querySelector('[role="status"]')).not.toBeNull();
    const source = image.src;
    image.src = 'blob:https://example.test/stale';
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(host.querySelector('[role="alert"]')).toBeNull();

    image.src = source;
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be opened');
  });

  it('positions an image with pointer capture and the alternate slider controls', () => {
    const fixture = createCropper();
    const host: HTMLElement = fixture.nativeElement;
    const viewport = host.querySelector<HTMLElement>('.neu-image-cropper__viewport')!;
    const capture = vi.fn();
    Object.defineProperty(viewport, 'setPointerCapture', { value: capture });
    const bounds = vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    viewport.dispatchEvent(dragEvent('pointerdown'));
    expect(capture).not.toHaveBeenCalled();

    loadImage(fixture);
    const [zoom, horizontal, vertical] = imageSliders(host);
    expect(vertical.disabled).toBe(true);
    viewport.dispatchEvent(dragEvent('pointerdown', { isPrimary: false }));
    viewport.dispatchEvent(dragEvent('pointerdown', { button: 2 }));
    expect(capture).not.toHaveBeenCalled();
    viewport.dispatchEvent(dragEvent('pointerdown'));
    viewport.dispatchEvent(dragEvent('pointermove', { pointerId: 2, clientX: 50 }));
    fixture.detectChanges();
    expect(horizontal.value).toBe('50');

    viewport.dispatchEvent(dragEvent('pointermove', { clientX: 75, clientY: 75 }));
    viewport.dispatchEvent(dragEvent('pointercancel', { pointerId: 2 }));
    viewport.dispatchEvent(dragEvent('pointermove', { clientX: 60 }));
    fixture.detectChanges();
    expect(capture).toHaveBeenCalledExactlyOnceWith(1);
    expect(horizontal.value).toBe('90');
    expect(vertical.value).toBe('50');

    viewport.dispatchEvent(dragEvent('pointercancel'));
    viewport.dispatchEvent(dragEvent('pointermove', { clientX: 90 }));
    fixture.detectChanges();
    expect(horizontal.value).toBe('90');

    bounds.mockReturnValue(new DOMRect(0, 0, 0, 200));
    viewport.dispatchEvent(dragEvent('pointerdown'));
    viewport.dispatchEvent(dragEvent('pointermove', { clientX: 50 }));
    viewport.dispatchEvent(dragEvent('lostpointercapture'));
    fixture.detectChanges();
    expect(horizontal.value).toBe('90');

    moveSlider(zoom, '200');
    fixture.detectChanges();
    expect(vertical.disabled).toBe(false);
    moveSlider(horizontal, '25');
    moveSlider(vertical, '75');
    fixture.detectChanges();
    expect(loadTransform(host)).toBe('translate(-16.666666666666668%, -37.5%)');
  });

  it('blocks a second export and ignores movement until the current export finishes', () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      { drawImage } as unknown as CanvasRenderingContext2D,
    );
    let complete: BlobCallback | undefined;
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => (complete = callback));
    const fixture = createCropper();
    loadImage(fixture);
    const host: HTMLElement = fixture.nativeElement;
    const viewport = host.querySelector<HTMLElement>('.neu-image-cropper__viewport')!;
    const capture = vi.fn();
    Object.defineProperty(viewport, 'setPointerCapture', { value: capture });
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
    viewport.dispatchEvent(dragEvent('pointerdown'));

    const apply = buttons(fixture)[1];
    apply.click();
    apply.click();
    viewport.dispatchEvent(dragEvent('pointerdown'));
    viewport.dispatchEvent(dragEvent('pointermove', { clientX: 60 }));
    fixture.detectChanges();
    expect(drawImage).toHaveBeenCalledOnce();
    expect(capture).toHaveBeenCalledOnce();
    expect(imageSliders(host)[1].value).toBe('50');
    expect(apply.disabled).toBe(true);

    complete?.(null);
    fixture.detectChanges();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be created');
    expect(host.querySelector('img')).not.toBeNull();
    expect(apply.disabled).toBe(false);
  });

  it('allows a retry when the canvas cannot be opened and reports rasterization failures', () => {
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValueOnce(null);
    const fixture = createCropper();
    loadImage(fixture);
    const host: HTMLElement = fixture.nativeElement;
    const apply = buttons(fixture)[1];
    apply.click();
    fixture.detectChanges();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be created');
    expect(apply.disabled).toBe(false);

    context.mockImplementationOnce(() => { throw new Error('Canvas unavailable'); });
    apply.click();
    fixture.detectChanges();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be created');
    expect(apply.disabled).toBe(false);
  });

  it.each(['aspectRatio', 'file'] as const)('drops an encoded result when %s changes', (input) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D,
    );
    let complete: BlobCallback | undefined;
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => (complete = callback));
    const fixture = createCropper();
    const cropped = vi.fn();
    fixture.componentInstance.cropped.subscribe(cropped);
    loadImage(fixture);
    buttons(fixture)[1].click();
    fixture.componentRef.setInput(input, input === 'aspectRatio' ? 16 / 9 : imageFile('replacement.png'));
    complete?.(new Blob(['stale crop'], { type: 'image/png' }));
    expect(cropped).not.toHaveBeenCalled();
  });
});

function loadTransform(host: HTMLElement): string {
  return host.querySelector('img')!.style.transform;
}
