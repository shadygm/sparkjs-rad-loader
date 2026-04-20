# SparkJS RAD Renderer

A minimal web-based renderer for Gaussian Splatting RAD files with drag-and-drop support.

**[Live Demo](https://yourusername.github.io/sparkjs-rad-loader)**

## Features

- **Drag & Drop**: Load your own `.rad` files by dragging and dropping them onto the page
- **Interactive Controls**: Orbit, pan, and zoom around the splat
- **LOD Control**: Adjust Level of Detail and point size via GUI
- **GitHub Pages Ready**: Deploys automatically on every push to main

## Local Development

```bash
npm install
npm start
```

Then open http://localhost:3000

## Usage

1. **Drag & Drop**: Simply drag a `.rad` file from your computer and drop it onto the page
2. **Or load default**: Place a `splat.rad` file in the project root to load it automatically

### Controls

- **Left Click + Drag**: Rotate camera
- **Right Click + Drag**: Pan camera
- **Scroll**: Zoom
- **GUI Panel**: Adjust LOD and point size settings

## Deployment to GitHub Pages

### Option 1: GitHub Actions (Recommended)

1. Push this repo to GitHub
2. Go to **Settings → Pages**
3. Set **Source** to "GitHub Actions"
4. The workflow in `.github/workflows/deploy.yml` will automatically deploy on every push to main

### Option 2: Manual Deploy

```bash
npm install
npm run deploy
```

## File Format

This renderer supports `.rad` files (Gaussian Splatting RAD format). The RAD format is a compressed representation of 3D Gaussian splats optimized for web rendering.

## License

MIT
