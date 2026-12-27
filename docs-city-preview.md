# City-world development preview

Live city mode: https://shaunferns.github.io/an_arts_story/city/. Development previews can be built separately before release.

## How to run
The branch workflow **Build city-world development preview** creates a downloadable `city-world-preview` artifact; unpack it, serve the folder using `python3 -m http.server 8765`, open http://localhost:8765/city/. The original narrative remains at /geo/. City mode is opt-in via /geo/?city=1. The workflow never deploys to the existing GitHub Pages site.

## Scope of this iteration
- Retains the photographed core Grangegorman models and the same Rathdown coordinate anchor, and uses the existing 1 km OSM snapshot as a bounded fallback.
- Generates a 3,072 × 3,072 m OSM extract spanning the northern city centre and Aungier Street. Confirmed OSM campus IDs: Linenhall way/294345896, Bolton Street way/32866856, Aungier Street way/491225681. The latter requires expanded data.
- Uses 256 m chunk ownership metadata, lazy loading, batched geometry, disposal, and collision checks, with unavailable chunks blocked.
- Procedural building massing with known height/storey data where available and estimated heights otherwise. Some long, complex water polygons and bridges are simplified; the Liffey width is estimated if missing. The existing provisional elevation model is retained; no surveyed city terrain is implied.
- Default cycling, realistic prototype speed, braking, optional auto-cycle, steering and walking mode. Touch controls, destination bearings and original-story link. Bearing is straight-line, not navigation.
- A simple Luas geometry ride preview between mapped Broadstone, Dominick and St Stephen's Green stops when a connected track path is available; no schedules, real service routing, ticketing, or verified platform access. Boarding requires proximity; alighting seeks a clear location.
- Preserves normal story save keys and does not persist city-mode movement into the narrative.

## Street-level visual polish
- Original shared façade materials with distinct brick, stone, render and modern glass treatments, storey and window rhythms, and estimated roof finishes. Tag-provided heights are retained; missing heights are now varied by building type and footprint.
- Textured asphalt and paving, illustrative kerbs and dashed centre markings, twin tram rails, limited lamp and vegetation placements; geometry remains batched per chunk. These are visual estimates, not verified lane, pavement or tree inventories.
- Articulated seated cyclist, turning handlebars and spinning wheels, progressive throttle, coasting, braking and camera collision checks; original narrative controls remain separate.
- A compact speed and navigation HUD with a hideable map and expandable Luas control. Local city shadows are refreshed when the player travels or loads geometry, rather than every frame.
- No additional story or gameplay missions.

## Pending validation and development
Test actual expanded geographic coverage and traversability from Rathdown to Linenhall/Bolton Street and across the Liffey to Aungier Street. Inspect the render at street level, especially river boundaries, bridges, track intersections and chunk transitions. Benchmark on physical mobile and laptop hardware. Add dedicated photo-informed landmark models for the three new sites, improve pedestrian/cycle accessibility, correct road/bridge heights, add Overture building metadata and actual elevation data if licensing and spatial resolution are suitable. Replace approximate tram routing with verified directional routes, platforms and animated vehicles. No story development has been added in this iteration.

## Sources
OSM contributors under ODbL: https://www.openstreetmap.org/copyright
TU Dublin campus maps: https://www.tudublin.ie/explore/our-campuses/
Existing city coordinate system: geo/data.json
Bolton Street campus: https://www.openstreetmap.org/way/32866856
Linenhall: https://www.openstreetmap.org/way/294345896
Aungier Street: https://www.openstreetmap.org/way/491225681
