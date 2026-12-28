# Grangegorman architecture production release

Opt-in production test: /geo/?city=1&start=east-quad&blender=1. The default game is unchanged. The authoring source is the editable Grangegorman Campus Architectural v3 Blender master; the browser contains generated packages, not the master.

- 18 named recovered assets; LOD0 close geometry and LOD1 reduced assets.
- 20 environment packages: terrain, original East Quad public realm, recovered campus public realm, reference-informed landscape study, and 16 original owner tiles (roads, footpaths, vegetation, markings, street furniture).
- Original coordinates and OSM/entrance-aware navigation/collision retained. The coarse base terrain is masked only when a validated replacement loads. Each streamed surface tile replaces only the corresponding original owner/material batches.
- Neutral daylight and material response, real-scale original masonry, limestone, granite, asphalt, grass, and improved foliage. Architectural and courtyard treatment is reference-informed, not a measured site survey.
- Bounded loading, LOD hysteresis, resource disposal; gzip and digest validation. Desktop local directional shadows, mobile lower load and projected building contact shadows.
- Reproduce in Blender 4.3: refine-campus-v3.py from v2 master; export-campus-v3.py to output directory; package-campus-v3.py. All full-detail geometry stays in master. Public realm export selectively reduces tiny leaf and branch islands without editing source. Run Node package validation and Playwright acceptance test.

References: https://www.mfsgroup.com/project/tu-dublin-academic-hub-grangegorman/ ; https://fcbstudios.com/projects/central-quad-for-tu-dublin/ ; https://www.ste.ie/east-quad-grangegorman-ahr-architects
