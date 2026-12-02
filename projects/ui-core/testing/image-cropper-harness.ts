import { ComponentHarness } from '@angular/cdk/testing';

export class NeuImageCropperHarness extends ComponentHarness {
  static hostSelector = 'neu-image-cropper';
  private readonly preview = this.locatorForOptional('.neu-image-cropper__viewport[role="img"]');
  private readonly error = this.locatorForOptional('.neu-image-cropper__error[role="alert"]');
  private readonly cancelButton = this.locatorFor('.neu-image-cropper__actions > button:first-of-type');
  private readonly applyButton = this.locatorFor('.neu-image-cropper__actions > button:last-of-type');
  private readonly slider = (index: number) =>
    this.locatorFor(`.neu-image-cropper__controls > neu-slider:nth-of-type(${index}) input[type="range"]`)();

  async isReady(): Promise<boolean> {
    return Boolean(await this.preview());
  }

  async getError(): Promise<string | null> {
    const error = await this.error();
    return error ? error.text() : null;
  }

  async isApplyEnabled(): Promise<boolean> {
    return !(await (await this.applyButton()).getProperty<boolean>('disabled'));
  }

  async apply(): Promise<void> {
    await (await this.applyButton()).click();
  }

  async cancel(): Promise<void> {
    await (await this.cancelButton()).click();
  }

  /** Reads the zoom percentage exposed by the slider. */
  async getZoom(): Promise<number> {
    return this.getSliderValue(1);
  }

  async setZoom(percent: number): Promise<void> {
    await this.setSliderValue(1, percent);
  }

  /** Reads the position percentage for the chosen axis. */
  async getPosition(axis: 'horizontal' | 'vertical'): Promise<number> {
    return this.getSliderValue(axis === 'horizontal' ? 2 : 3);
  }

  async setPosition(axis: 'horizontal' | 'vertical', percent: number): Promise<void> {
    await this.setSliderValue(axis === 'horizontal' ? 2 : 3, percent);
  }

  private async getSliderValue(index: number): Promise<number> {
    return Number(await (await this.slider(index)).getProperty<string>('value'));
  }

  private async setSliderValue(index: number, value: number): Promise<void> {
    const slider = await this.slider(index);
    if (await slider.getProperty<boolean>('disabled')) return;
    await slider.setInputValue(String(value));
    await slider.dispatchEvent('input');
  }
}
