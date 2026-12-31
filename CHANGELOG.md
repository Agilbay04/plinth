# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2026-12-31

### Added

- Select one or more objects with a lasso before removing the background. Areas outside the selection become transparent without changing the image dimensions.
- Undo the last selected area or clear all areas before processing.

### Changed

- Choosing an image opens the selection screen. Background removal starts only after confirming the selection or choosing to keep all foreground objects.

## [0.2.0] - 2026-12-31

### Added

- BiRefNet-Lite and BiRefNet as alternatives to the default IS-Net model. Switch models to reprocess the current image.
- A before-and-after comparison slider and a 2× magnifier for inspecting cutout edges.
- Indonesian and English interface languages, plus System, Light, and Dark appearance settings.

### Changed

- Desktop editing and export controls sit beside the preview, leaving more room for portrait images.

## [0.1.1] - 2026-12-30

### Added

- Added 5:4, 3:4, and 9:16 crop presets and a processing animation that respects reduced-motion preferences.

### Changed

- Exports keep the full image by default. Crop handles appear only after a crop option is selected.

### Fixed

- Progress updates reach subsequent images when the model is cached. Downloads show an indeterminate bar when the total is unknown.
- Non-square previews return to their original display size after a rotation round trip on mobile.
- Horizontal and vertical flips follow the displayed image axes after rotation, in preview and export.
- Mobile rotate controls align with the crop controls, and color controls stay inside the export card.

## [0.1.0] - 2026-12-29

### Added

- Local-first, client-side background removal with `@imgly/background-removal` — zero backend, zero uploads, zero accounts.
- Drag-and-drop / file-picker image intake with strict validation (PNG, JPG, WebP; 15 MB max) and inline error reporting.
- Processing progress feedback across model download and inference phases.
- Preview modes: side-by-side, cutout-only (checkerboard), and original-only views.
- Export as transparent PNG or WebP via HTML Canvas, with optional solid background fill (presets + custom color) and WebP quality control.
- Post-removal Crop (Free, 1:1, 4:5, 4:3, 16:9 presets with drag handles and move), Rotate (−90°/+90°), and Flip (horizontal/vertical), applied consistently in live preview and export.
- GitHub Actions CI/CD (Node 24.22.1 + pnpm): tests, typecheck, build, Docker smoke test, and Tailscale/SSH deploy to GHCR.
- Focused Vitest unit tests for validation, export helpers, and crop/transform geometry.
