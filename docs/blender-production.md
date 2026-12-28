# Grangegorman Blender production pilot — 28 December 2026

The native Blender master remains the source of truth. This is a staged, opt-in trial, not a production redesign. The existing city terrain, transport, mapped streets and collision logic are retained.

## Authoring
- Continue from Grangegorman-Campus-Architectural-v2.blend, not a blank scene.
- Authored assets keep original OSM IDs, positions in metres, separate editable objects and packed textures.
- Exterior material changes and Central Quad upper-facade inset panel pattern are visual interpretations, not a surveyed facade schedule. Photographic references: https://www.ste.ie/east-quad-grangegorman-ahr-architects ; https://clayandco.com/projects/tud-campus ; https://fcbstudios.com/projects/central-quad-for-tu-dublin/
- Preserve source asset geometry; source attribution: OpenStreetMap contributors (ODbL 1.0), https://www.openstreetmap.org/copyright and original project artwork.

## Export
```bash
blender -b Grangegorman-Campus-Architectural-v2.blend --python tools/blender/export-campus.py -- ./campus-build
python3 tools/blender/package-campus.py ./campus-build
```
The export joins meshes per building but retains material primitives and original world positions. LOD1 omits small, distant details, some facade steel, Central Quad's fine stone ribs and East Quad's connected interior components. Some simple assets have identical levels, by design. Gzip reduces transfer size; the browser decompresses before GLTFLoader. No Draco dependency is required. Assets use X east, Y elevation and Z south; Blender authoring uses X east, Y north and Z elevation.

## Preview
Only East Quad, Central Quad and the Academic Hub & Library are wired to the pilot. Use `/geo/?city=1&start=east-quad&blender=1` on a branch-served preview. Main remains unchanged. If a baseline asset cannot load or is displaced, the existing renderer remains authoritative for that OSM ID. LOD1 is retained after load; LOD0 loads in proximity and is disposed beyond 180m. Desktop and mobile use separate proximity thresholds. Existing OSM and entrance-aware collision remains authoritative; geometry bounding boxes are not collision proxies. Interior and door interactions still require validation. This is not a full spatial-streaming replacement: the three baseline assets load before city construction. Future work: replace terrain and public realm, camera-level visual review, expand the pilot asset list, mobile profiling, full city streaming and collision checks.
