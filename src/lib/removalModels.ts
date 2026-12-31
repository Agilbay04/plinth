export const REMOVAL_MODELS = [
  { mode: 'standard', label: 'IMG.LY - IS-Net FP16', sizeMb: 88, use: 'Default for people, products, and everyday photos.' },
  { mode: 'detail', label: 'shozebDev - BiRefNet-Lite FP16', sizeMb: 98, use: 'Try for products or other objects when you want a cleaner outline.' },
  { mode: 'full', label: 'onnx-community - BiRefNet 512 FP16', sizeMb: 473, use: 'Full model for complex subjects and fine edges. Best tried on a desktop.' },
] as const;

export type RemovalMode = (typeof REMOVAL_MODELS)[number]['mode'];

export function getRemovalModel(mode: RemovalMode) {
  return REMOVAL_MODELS.find((model) => model.mode === mode)!;
}
