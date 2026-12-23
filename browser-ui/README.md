# VKF browser geometry

Import individual ES modules from `@vektor-flow/geometry`. No compiler or DOM is loaded at import time.

- `snap` indexes projected points and edges once per drag. Pass the original document, moving vertex IDs, moving and copied edge IDs, projection and CSS pixel radius to `snapIndex`. Call the returned function with current positions, a repeat flag and a callback receiving source, target and hit metadata. The caller ranks candidates and commits edits.
- `contact` finds curve and surface contacts. `coordinates` projects local frames and transforms camera gestures.
- `color-slice` and `colormap` use normalized RGBA. Stop edits mutate the supplied array. Pass a new array to the renderer when committing changes.
- `fields` generates WebGL 2 shader sources from trusted VKF GLSL expressions. `renderer` draws them on a dedicated canvas. Supply the VKF simplex builder for screen-space strokes.
- `symbolic` uses a supplied scoped compiler. `inferPlot` updates the supplied plot sources and span classification.

Run `node --test tests/browser-geometry.test.mjs` from the repository root.
