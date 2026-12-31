import { AutoModel, RawImage, ViTImageProcessor, env, type Tensor } from '@huggingface/transformers';
import type { DetailMessage, WorkerJob } from './detailRemoval';
import type { ProgressStage } from './removeBackground';

// The 1024×1024 ONNX export exceeded the WASM allocator on Chromium.
const modelId = 'shozebDev/birefnet-lite-512-onnx';
const revision = 'a1ef059c89d8982b4b5f801915024d8e2d55ea87';

env.allowLocalModels = false;

const processor = new ViTImageProcessor({
  do_resize: true,
  size: { width: 512, height: 512 },
  resample: 2,
  do_rescale: true,
  rescale_factor: 1 / 255,
  do_normalize: true,
  image_mean: [0.485, 0.456, 0.406],
  image_std: [0.229, 0.224, 0.225],
});
let engine: ReturnType<typeof AutoModel.from_pretrained> | undefined;
let fullEngine: ReturnType<typeof AutoModel.from_pretrained> | undefined;

function send(message: DetailMessage) {
  self.postMessage(message);
}

function stage(label: ProgressStage) {
  send({ progress: { stage: label, percent: null } });
}

async function predict(image: RawImage, mode: WorkerJob['mode']): Promise<Tensor> {
  if (mode === 'full') {
    if (!fullEngine) {
      stage('Downloading BiRefNet');
      fullEngine = AutoModel.from_pretrained('onnx-community/BiRefNet_512x512-ONNX', {
        revision: 'b0b30aff33d009f6bcd7dacdc3cdcf2f8f42175b', device: 'wasm', dtype: 'fp16',
        session_options: { enableMemPattern: false, enableCpuMemArena: false },
      });
    }
    const model = await fullEngine;
    stage('Preparing image');
    const { pixel_values } = await processor(image.clone());
    stage('Removing background');
    const { output_image } = await model({ input_image: pixel_values }) as { output_image: Tensor };
    return output_image.squeeze(0).sigmoid();
  }
  if (!engine) {
    stage('Downloading BiRefNet-Lite');
    engine = AutoModel.from_pretrained(modelId, { revision, device: 'wasm', dtype: 'fp16' });
  }
  const model = await engine;
  stage('Preparing image');
  const { pixel_values } = await processor(image.clone());
  stage('Removing background');
  const { output_image } = await model({ input_image: pixel_values }) as { output_image: Tensor };
  return output_image.squeeze(0).sigmoid();
}

self.onmessage = async ({ data: { file, mode } }: MessageEvent<WorkerJob>) => {
  try {
    stage('Preparing image');
    const image = (await RawImage.fromBlob(file)).rgba();
    // Process a copy so pre-processing cannot discard the source alpha.
    const matte = await predict(image, mode);
    stage('Applying mask');
    const mask = await RawImage.fromTensor(matte.mul(255).to('uint8'))
      .resize(image.width, image.height);
    // Multiply instead of replacing alpha so transparent source pixels stay transparent.
    image.data.forEach((value, index, data) => {
      if (index % 4 === 3) data[index] = Math.round(value * (mask.data[index >> 2] ?? 0) / 255);
    });
    stage('Encoding result');
    send({ blob: await image.toBlob('image/png') });
  } catch (error) {
    send({ error: error instanceof Error ? error.message : 'Background removal failed' });
  }
};
