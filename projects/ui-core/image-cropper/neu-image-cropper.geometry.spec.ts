import { cropAspectRatio, cropPosition, cropRect, exportSize } from './neu-image-cropper.geometry';

describe('cropping geometry', () => {
  it('centers the largest square crop inside a landscape image', () => {
    expect(cropRect({ width: 600, height: 400 }, 1, 100, 50, 50)).toEqual({
      width: 400,
      height: 400,
      x: 100,
      y: 0,
    });
  });

  it('keeps the source rectangle inside the image when zooming and panning to an edge', () => {
    const rect = cropRect({ width: 400, height: 600 }, 16 / 9, 200, 100, 100);
    expect(rect.width / rect.height).toBeCloseTo(16 / 9);
    expect(rect.x + rect.width).toBe(400);
    expect(rect.y + rect.height).toBe(600);
  });

  it('bounds the frame ratio and panning values', () => {
    expect(cropAspectRatio(0)).toBe(1);
    expect(cropAspectRatio(0.05)).toBe(1 / 8);
    expect(cropAspectRatio(100)).toBe(8);
    expect(cropPosition(Infinity)).toBe(50);
    expect(cropPosition(-20)).toBe(0);
    expect(cropPosition(200)).toBe(100);
  });

  it('caps the output dimensions without upscaling small crops', () => {
    expect(exportSize({ x: 0, y: 0, width: 3840, height: 2160 })).toEqual({
      width: 2048,
      height: 1152,
    });
    expect(exportSize({ x: 0, y: 0, width: 32, height: 18 })).toEqual({ width: 32, height: 18 });
  });
});
