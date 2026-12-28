# Grangegorman environmental production release 4.0

Test: https://shaunferns.github.io/an_arts_story/geo/?city=1&start=east-quad&blender=1&release=4.0

## Authoring and runtime
- Master is Grangegorman-Campus-Architectural-v4.blend. Start from v3.1; the full building collections, geographic alignment, original texture assets, and editable contextual buildings are retained. Run scripts/refine-campus-v4.py, then the courtyard cap correction in scripts/fix-courtyard-v4.py. The release includes 18 authored buildings and 20 environment packages.
- Recovered East Quad gold cladding is restored to the original UV-mapped texture (it had been accidentally replaced by masonry in v3); neutral metallic reflection and corrected real-scale horizontal brick courses. Subtle real-scale PBR limestone, historic masonry, slate, paving, asphalt, grass and planting materials replace obvious repeated high-contrast noise. Signs and glazing hierarchy retained.
- Courtyard mapped wall footprints are retained but excessive generic 2m walls are reduced to seating height within the courtyard. Mature courtyard tree and smaller companion tree; varied perennial and grass species on mapped East Quad beds, low planting beside library seating. Placement and wall treatment are reference-informed environmental study, not surveyed.
- Ambient population reuses the original skinned walking and cycling rigs and independent mixers. Spawn positions and paths are sampled against the actual collision, loaded OSM paths and planter rules; pedestrians yield to the player. Lower population count on phones. Parked bicycles use merged, instanced materials in actual bike rack locations.
- Mapped route guidance uses mode-aware Dijkstra over the walkable/cyclable road graph, including route corridor data independently of rendering. No claim of statutory cycle-route legality; paths are illustrative and based on mapped access tags. If no graph path is available, show a labelled bearing, not a fictional route.
- 56 GLB packages; shared content-addressed external texture files reduce transfer, reuse across LODs, retain all alpha and normal maps. Runtime reference-counts common GPU textures; assets load with the existing mobile/desktop distance hysteresis and collision fallback. Full-detail material textures remain packed in Blender. Lower-cost mobile lighting and shadows remain in place.
- Rendered via Three.js; no change to default legacy story or city entry. Do not start over or migrate engines. Detailed topographic heights remain provisional.

## Rebuild
1. Open V3.1 Blender master; run `blender -b MASTER --python scripts/refine-campus-v4.py -- OUTPUT`.
2. Run `blender -b OUTPUT/Grangegorman-Campus-Architectural-v4.blend --python scripts/export-campus-v4.py -- OUTPUT/game-assets-v4`, followed by courtyard cap correction with `-- OUTPUT/game-assets-v4 scripts/export-campus-v4.py`.
3. Run `python scripts/package-campus-v4.py OUTPUT/game-assets-v4` (Pillow needed). Upload gzip GLBs, manifest and textures folder. Run Node and browser acceptance tests.
4. Save the Blender master separately. The runtime package is not its replacement.

References: https://www.mfsgroup.com/project/tu-dublin-academic-hub-grangegorman/ ; https://fcbstudios.com/projects/central-quad-for-tu-dublin/ ; https://www.ste.ie/east-quad-grangegorman-ahr-architects ; https://www.openstreetmap.org/copyright

Final screenshot-led review: apply scripts/final-material-pass-v4.py to the master, then scripts/final-package-pass-v4.py to the production directory (output directory and generated source images directory arguments). This deliberately neutralises the paving and historic masonry palette and reduces lawn normal-map strength. Browser commuter variants preserve the original Blender woven fabric detail, normalize its tint for readable oak, slate and muted jacket colours, and vary walking helmets and stature without altering the base asset.
