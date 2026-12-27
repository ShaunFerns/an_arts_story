# Cloud Blender asset pipeline — proof of concept

This is a non-surveyed, original campus-inspired scene for testing the production pipeline. It is not a map or accurate architectural depiction of TU Dublin. It is not used by the live game.

Source geometry is generated in Blender using Python, in metres; the authoring file preserves individually editable objects. The runtime GLB is built by batching geometry by material and excludes the camera and lights. Larger real campus chunks should be batched spatially as well.

## Run locally or on a cloud runner

From this directory:

```sh
blender -b --python-exit-code 1 --python build_scene.py -- output
npm install --no-audit --no-fund --no-save three@0.160.0 playwright@1.56.1
mkdir -p vendor/addons
cp node_modules/three/build/three.module.js vendor/three.module.js
cp -R node_modules/three/examples/jsm/. vendor/addons/
node import_test.mjs
npx playwright install --with-deps chromium
python3 -m http.server 8765 &
node browser-check.mjs
```

Open localhost:8765/viewer.html to orbit the model. The same pinned Three.js r160 version is used by the live game. Rendering mobilised asset output still needs testing on physical phones. For a real landmark, collect architectural reference photographs and verified footprints, then calibrate materials, vegetation and game-camera views. No mobile FPS claim follows from the static asset test.
