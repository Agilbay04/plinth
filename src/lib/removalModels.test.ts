import { expect, it } from 'vitest';
import { REMOVAL_MODELS } from './removalModels';

it('offers only the supported models in ascending download size', () => {
  expect(REMOVAL_MODELS.map(({ mode, label, sizeMb }) => [mode, label, sizeMb])).toEqual([
    ['standard', 'IMG.LY - IS-Net FP16', 88],
    ['detail', 'shozebDev - BiRefNet-Lite FP16', 98],
    ['full', 'onnx-community - BiRefNet 512 FP16', 473],
  ]);
});
