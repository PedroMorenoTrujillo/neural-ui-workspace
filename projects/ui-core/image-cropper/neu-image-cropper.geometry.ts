export interface ImageSize {
  readonly width: number;
  readonly height: number;
}

export interface CropRect extends ImageSize {
  readonly x: number;
  readonly y: number;
}

export function cropAspectRatio(ratio: number): number {
  return Number.isFinite(ratio) && ratio > 0 ? Math.min(8, Math.max(1 / 8, ratio)) : 1;
}

export function cropPosition(position: number): number {
  return Number.isFinite(position) ? Math.min(100, Math.max(0, position)) : 50;
}

export function cropRect(
  image: ImageSize,
  ratio: number,
  zoomPercent: number,
  horizontal: number,
  vertical: number,
): CropRect {
  const zoom = zoomPercent / 100;
  const width = Math.min(image.width, image.height * ratio) / zoom;
  const height = Math.min(image.height, image.width / ratio) / zoom;
  return {
    width,
    height,
    x: (image.width - width) * horizontal / 100,
    y: (image.height - height) * vertical / 100,
  };
}

export function exportSize(rect: CropRect): ImageSize {
  const scale = Math.min(1, 2048 / Math.max(rect.width, rect.height));
  return {
    width: Math.max(1, Math.round(rect.width * scale)),
    height: Math.max(1, Math.round(rect.height * scale)),
  };
}
