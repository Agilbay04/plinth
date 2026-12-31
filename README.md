# Plinth

Plinth removes image backgrounds directly in your browser. Your photos stay on your device: no uploads, account, or backend for image processing. Each model downloads on first use and can be reused from the browser cache.

## Screenshots

### Light

![Plinth desktop workspace in light mode, comparing a product photo with its transparent cutout](docs/screenshots/light.jpg)

### Dark

![Plinth desktop workspace in dark mode with the same before-and-after comparison](docs/screenshots/dark.jpg)

## Features

- **Image input:** Drop or select a PNG, JPEG, or WebP image up to 15 MB.
- **Object selection:** After choosing an image, keep all foreground objects or draw a separate loop around each object to keep. Processing starts after you confirm. Plinth removes the background and makes everything outside the selected areas transparent without cropping the image.
- **Interface language:** Switch between Indonesian and English without resetting the current edit.
- **Appearance:** Use the header icon to switch between System, Light, and Dark.
- **Background removal:** Switch models to reprocess the same image without selecting it again.
- **Preview:** Drag the before-and-after slider, view either image on its own, or inspect cutout edges with the 2× magnifier.
- **Editing:** Crop freely or with an aspect-ratio preset, rotate in 90° steps, and flip horizontally or vertically.
- **Export:** Keep the background transparent or choose a solid color. Save as PNG or WebP with adjustable WebP quality.

## Models

- [IMG.LY - IS-Net FP16](https://github.com/imgly/background-removal-js) · **~88 MB**. Default for people, products, and everyday photos.
- [shozebDev - BiRefNet-Lite FP16](https://huggingface.co/shozebDev/birefnet-lite-512-onnx) · **~98 MB**. An alternative for product photos and other objects.
- [onnx-community - BiRefNet 512 FP16](https://huggingface.co/onnx-community/BiRefNet_512x512-ONNX) · **~473 MB**. The full model for complex subjects; best tried on a capable desktop.

Sizes refer to model downloads, not photo uploads. See the [BiRefNet and BiRefNet-Lite license notice](public/licenses/BiRefNet.txt).
