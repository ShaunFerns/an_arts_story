# East Quad landmark district

The expanded Three.js city uses geographic footprint IDs from the existing OSM snapshot. The East Quad-specific authored building and public realm from the original campus are now retained in the unified city, with world-space mesh batching, shared maps, distance culling, mobile vegetation thinning and local contact shading. Generic geometry is suppressed only for the exact landmark IDs; collision footprints and all city transport controls remain. The plaza beds are collidable. The surrounding district includes the Printmaking Workshop, Clocktower and St Laurence, cycle parking and the Broadstone approach. The original game is not replaced.

Review URL: /geo/?city=1&start=east-quad

Reference: TU Dublin's [East Quad building profile](https://www.tudublin.ie/media/website/explore/our-campuses/city-centre-campuses/grangegorman/documents/East-Quad.pdf), [AHR project](https://www.ahr.co.uk/projects/east-quad-building), [Ste Murray architectural photographs](https://www.ste.ie/east-quad-grangegorman-ahr-architects), and existing OSM data (attribution in game). The heights, architectural details, surface finishes and planting are photograph-informed estimates, not an as-built survey. Reflections, brick textures and contact lighting are original runtime artwork.

The preview workflow compares the generic baseline with the authored district on desktop and mobile; pages deployment runs the existing city tests and the landmark smoke check. No render is a guarantee of physical device frame rate.
