import {Vector2, Vector4, MathUtils} from 'three';
import {PALETTE} from './primitives.js';

// Sectioned water needs to read on the face of the cut, even in a front
// elevation where the actual top is only a pixel wide. Shade the existing
// skin. No second surface, displaced vertices, scene copy or reflection pass.
// In communicating vessels the water below a submerged divider has a
// single depth tint. Introduce the other level only INSIDE the column,
// starting at the lip. The two lateral limits lie within the solid walls.
function depthShader(surface, track) {
  if (surface?.column) {
    // The rectangular drain opens into a full-width trough above the foot.
    const extent = surface.rectangular ? 'p.y > waterColumn.w || ' : '';
    return `
      float coord = ${surface.rectangular ? 'p.x' : 'length(p.xz)'};
      bool insideColumn = ${extent}(coord >= waterColumn.x && coord < waterColumn.y);
      float fraction = insideColumn ? smoothstep(waterColumn.z, waterColumn.w, p.y) : 0.;
      float depth = mix(waterLevel.y, waterLevel.x, fraction) - p.y;`;
  }
  if (surface?.gate) return `
    // Across the leaf thickness, including the open passage below its toe.
    float offset = dot(p.xy, waterGate.xy) - waterGate.z;
    float tail = smoothstep(-waterGate.w, waterGate.w, offset);
    tail *= 1. - smoothstep(waterLevel.y, waterLevel.y + waterGate.w, p.y);
    float depth = mix(waterLevel.x, waterLevel.y, tail) - p.y;`;
  return track || surface ? 'float depth = waterLevel.x - p.y;' : 'float depth = .75;';
}

// Use the same physical travel on the top and on the cut face. The
// cross-stream coordinate continues down from the waterline at the edge.
const currentShader = `
        float along = dot(p.xz, currentAxis.xy) / currentAxis.z - currentTravel;
        float transverse = dot(p.xz, vec2(-currentAxis.y, currentAxis.x)) + max(0., depth);
        vec2 st = vec2(transverse * currentAxis.w, along);
        float streak = texture2D(currentMap, st).a;
        float shine = smoothstep(.865, .982, streak) * (.24 + .76 * shallow);
        aqua *= .83 + .19 * streak;
        sky += shine * (.19 + .17 * surface);
`;

function shadeWater(material, phase, level, surface, track, current) {
  const depth = depthShader(surface, track);
  material.customProgramCacheKey = () => 'section-water-' + depth + (current ? '-current' : '');
  material.onBeforeCompile = shader => {
    if (current) {
      const {axis, length, across} = current;
      shader.uniforms.currentMap = {value: current.map};
      shader.uniforms.currentAxis = {value: new Vector4(axis.x, axis.y, length, across)};
      shader.uniforms.currentTravel = current.travel;
    }
    shader.uniforms.waterPhase = phase;
    shader.uniforms.waterLevel = level;
    if (surface?.column) shader.uniforms.waterColumn = {value: surface.column};
    if (surface?.gate) shader.uniforms.waterGate = {value: surface.gate};
    shader.vertexShader = 'varying vec3 waterPoint;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      waterPoint = (modelMatrix * vec4(transformed, 1.)).xyz;`,
    );
    shader.fragmentShader = `
      ${current ? 'uniform sampler2D currentMap; uniform vec4 currentAxis; uniform float currentTravel;' : ''}
      uniform float waterPhase;
      uniform vec2 waterLevel;
      uniform vec4 waterColumn;
      uniform vec4 waterGate;
      varying vec3 waterPoint;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      {
        vec3 p = waterPoint;
        ${depth}
        float top = smoothstep(0.88, 0.995, inverseTransformDirection(normal, viewMatrix).y);
        float rim = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        float px = clamp(fwidth(p.y), .003, .025);
        float line = (1. - top) * (1. - smoothstep(.006, .014 + px, abs(depth)));
        float under = 1. - smoothstep(.009, .045 + px, abs(depth - .026));
        float shallow = exp(-1.35 * max(0., depth));
        float surface = top * (1. - smoothstep(.001, .016, abs(depth)));

        // Three crossing, periodic wave trains. The steepest facets turn
        // toward the sky in short moving glints. Only the free surface
        // ripples. Vertical glass cuts, pipes and pistons stay legible.
        float glint = 0.;
        if (surface > .01 || line > .01) {
          float swell = sin(3.1*p.z + 2.7*p.x - waterPhase);
          float a = sin(7.3*p.x + 13.1*p.z + swell - waterPhase);
          float b = sin(3.7*p.x - 23.6*p.z + waterPhase + 1.5*a + 2.*swell);
          float c = sin(11.6*p.x + 32.1*p.z - 2.*waterPhase + b);
          glint = smoothstep(1.32, 2.51, a + b + .72*c);
        }
        vec3 aqua = mix(vec3(.002,.113,.295), vec3(.011,.452,.65), shallow);
        aqua = mix(aqua, vec3(.025,.36,.56), surface);
        aqua *= 1. - .34 * under;
        float sky = (.038 + .36*glint)*surface + .12*rim*rim + (.44 + .27*glint)*line;
        ${current ? currentShader : ''}
        outgoingLight = mix(mix(aqua, outgoingLight, .22), vec3(.83,1.,1.), min(.93, sky));
        diffuseColor.a = min(.92, diffuseColor.a * (1.19 + .22*rim) +
          .32*line + .15*under + surface*(.065 + .16*glint));
      }
      #include <opaque_fragment>`);
  };
}

// Only these loads have an exposed, horizontal upper face. In particular
// a trapped water column ending at a piston must not get a meniscus.
// Numbered copies of the same bucket share a role here. Connected
// pools with multiple levels instead supply their own waterSurface.
const openWater = new Set([
  'moving-tide-water-level-reference',
  'retained-water-body', 'retained-water-in-channel-closed-cell',
  'headwater-entering-breast-wheel-nearly-at-axle-level', 'free-tailwater-after-breast-cell-discharge',
  'water-standing-in-trunk-b-over-shute-row-a', 'water-in-fixed-inlet-hopper',
  'variable-water-load-in-bucket', 'left-variable-water-load-with-horizontal-free-surface',
  'right-variable-water-load-with-horizontal-free-surface', 'gravity-level-water-load-in-bucket',
  'moving-stream-partly-immersing-curved-floats', 'water-carried-in-rigid-pot',
  'rightward-stream-partly-immersing-peripheral-pots', 'stream-immersing-lower-screw-inlet-and-driving-wheel',
  'gravity-low-water-pocket-advancing-one-pitch-per-revolution',
  'small-head-supply-water', 'tail-water-filling-sectioned-lower-tank', 'constant-supply-water-at-fixed-head',
  'lower-receiver-water-flowing-to-discharge', 'river-current-driving-rudder-downstream',
  'source-water-below-suction-pipe', 'source-water-below-modern-lift-pump', 'source-water-reservoir',
  'water-source-at-bottom-of-shallow-well', 'well-water-at-bottom-of-two-bucket-shaft',
  'left-bucket-water-payload', 'right-bucket-water-payload', 'well-water-filling-the-low-bucket',
  'fixed-lower-water-surface', 'water-carried-in-bailing-scoop', 'upper-channel-water-at-delivery-level',
  'lower-reservoir-entered-by-both-scoops', 'lower-reservoir-submerging-return-wheel-and-chain-intake',
  'common-water-source-reservoir-for-both-pump-inlets', 'water-reservoir-inside-hollow-base',
  'water-in-tub-round-and-under-the-bell', 'stationary-water-volume-above-drum-centerline',
]);

// Small clipped buckets store their points in a fixed buffer, with a dry,
// unused tail. Find the actual waterline in gravity coordinates, including
// when a bucket has tipped. Cache rigid, unmoving reservoirs.
function levelTracker(mesh, level) {
  let version = -1, x, y, z, h;
  return () => {
    const {attributes: {position}, index, drawRange} = mesh.geometry;
    const m = mesh.matrixWorld.elements;
    if (version === position.version && x === m[1] && y === m[5] && z === m[9] && h === m[13]) return;
    version = position.version;
    x = m[1]; y = m[5]; z = m[9]; h = m[13];
    let top = -Infinity;
    const partial = index && drawRange.count < index.count;
    const end = Math.min(drawRange.start + drawRange.count, partial ? index.count : position.count);
    for (let i = drawRange.start; i < end; i++) {
      const j = partial ? index.getX(i) : i;
      top = Math.max(top, x * position.getX(j) + y * position.getY(j) + z * position.getZ(j));
    }
    level.x = Number.isFinite(top) ? top + h : 0;
  };
}

export function applyWaterAppearance(model, id, period) {
  if (!(id >= 430 && id <= 469 || [387, 473, 477, 479, 480, 481].includes(id))) return;
  const phase = {value: 0};
  const seen = new Set(), currents = [];
  let active = false;
  model.root.traverse(mesh => {
    const material = mesh.material;
    if (!mesh.isMesh || !material?.isMeshStandardMaterial || !material.transparent ||
        material.userData.waterStream || material.vertexColors) return;
    const color = material.color.getHex();
    if (color !== PALETTE.fluid && !(id === 440 && color === 0x3aa6c8) &&
        !(id === 469 && color === 0x3e83a4) && !(id === 473 && color === 0x55a9c1)) return;

    const surface = mesh.userData.waterSurface;
    const current = mesh.userData.waterCurrent;
    if (current) currents.push(current);
    const track = !surface && openWater.has(mesh.userData.role?.replace(/-\d+$/, ''));
    // A piston and a reservoir can share a source material. Give only
    // independently moving levels their own uniforms.
    if (track || surface || current) {
      mesh.material = material.clone();
      mesh.castShadow = mesh.receiveShadow = false;
    } else if (seen.has(material)) return;
    else seen.add(material);
    const level = {value: surface?.levels ?? new Vector2()};
    if (track) mesh.onBeforeRender = levelTracker(mesh, level.value);
    mesh.material.depthWrite = false;
    shadeWater(mesh.material, phase, level, surface, track, current);
    active ||= Boolean(track || surface || current);
  });
  if (active) {
    const update = model.update;
    const waves = Math.max(1, Math.round(period * .55));
    model.update = function(time, ...args) {
      for (const current of currents) current.travel.value = MathUtils.euclideanModulo(time * current.rate, 1);
      phase.value = 2 * Math.PI * ((time / period * waves) % 1);
      return update.call(this, time, ...args);
    };
  }
}
