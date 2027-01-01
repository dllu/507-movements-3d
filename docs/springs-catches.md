# Leaf springs in catches, ratchets, hoists and the friction pulley

Codex (GPT-6) reviewed movements 174–286, with 253 and 277 covered in the separate coil and clock passes. The screen used the movement ledger and its earlier review notes, captions, production scene parts, and the local engravings. Eight mechanisms in this group show a flexible spring. The [source animation index](../src/data/source-animations.json) records no original 2D animation for any of the eight. The references for their shapes and working contacts are the engravings and captions. The timing remains the project's reconstruction.

## Visual and motion review

I compared the source views with the browser at rest and under load. The percentages measure the range of sampled centreline lengths divided by the shortest length over 241 poses in one authored cycle. They quantify geometric drift. Material strain would require a separate stress analysis. The 240 measurement starts at the end of the flared stock, the 267 measurement excludes the rounded caps, and 278 measures one of the mirrored half-bows.

| Plate | Before | After | Observation and decision |
| --- | ---: | ---: | --- |
| [186](../public/engravings/mm_186.png) | 0.203% | 0.0017% or less | The diagonal bar already bends at constant length. The last interval of the tongue grew **23.1%** when it rose into notch a. The tongue now bends over the three free intervals, with the horizontal reach shortened to preserve each length. |
| [188](../public/engravings/mm_188.png) | <0.0001% | unchanged | The foot slides in its clip while the head carries the other end. The reserve under the clip already supplies the changing free length. The limb still rests on the leaf head without a separately modelled snap. |
| [235](../public/engravings/mm_235.png) | 21.82% | <0.001% | A changing cubic ended on a fixed point of the lobe. Brown shows a flat leaf continuing into a little hook. The revised leaf keeps that curl, bends from the clamp and bears at a shifting point on the round lobe. |
| [240](../public/engravings/mm_240.png) | 1.56% | <0.001% | In [pass 127](ratchet-stop-240-review.md) C pivots on its own pin. The tapered eye stays fixed and the folded strip bears against the moving heel of C. The upper run stays horizontal. |
| [247](../public/engravings/mm_247.png) | 16.21% | <0.002% | The bow shortened and the rolled end changed its sweep during retraction. The root remains in the rod. The fixed-radius, fixed-sweep roll now slides along the arm to keep the bow length. |
| [251](../public/engravings/mm_251.png) | 7.16% | <0.001% | [Pass 128](p128-251.md) separates the bows into two fixed-length leaves. They meet vertically in a curved socket. Their outer tips slide along the jaws below the crossbar. |
| [267](../public/engravings/mm_267.png) | 3.78% | <0.001% | Four clipped leaves follow their respective arm flanks. The span to the corner shortens on release, and the metal between clip and flank bends to absorb that movement. |
| [278](../public/engravings/mm_278.png) | 4.50% | <0.007% | The shallow and deep bows previously had the same span. With the slotted middle on the pin seat, the tips now slide about 0.049 model units under B as the leaf flattens. The caught pose retains Brown's contact locations. No change to the rope bake or trip timing. |

The views used authored seconds 0 and 10.15 for 186, 0 and 8 for 188, 0 and 2.75 for 235, 0 and 0.98 for 240 (pass 127), 0 and 4.7 for 247, 0 and 2 for 251, 0 and 6 for 267, and 0 and 4.1 for 278. Close inspection included the return curl, the S-bend, the crossbar clearance, and the leaf tips beneath the elevator head. The spring in 247 remains partly hidden by the housing at the initial camera angle.

## Scope of the screen

- The clamp return biases in 174 and 180 have no visible spring. The two handles of 187 are rigid, unlike the spring-handle variants on the adjacent plates.
- The winding stop in 213 and the pawl or latch mechanisms in 225, 232, 233 and 236 have no separate spring visible on their plates. Inferred biases, validation studies and prescribed returns do not supply another spring mesh to deform.
- The paired views 262 and 263 call for a spring **or** weight pressing C against the cone. Neither device is drawn. The pressing spring and bearings in 265 and the off-plate valve load in 286 also lack visible spring geometry. These mechanisms retain their existing load assumptions.
- No further visible springs were identified in the rest of this range. Pinion leaves, recoil and helical threads were excluded.

## Checks and limits

The leaf shapes are constrained kinematic reconstructions. For 240 and 267 a two-variable tangent-angle solve closes the moving end while preserving interval lengths. The broad faces are triangulated across adjacent stations so that their triangles stay oriented through the bends. Neither the solver nor the end-loaded cantilever approximations in 186, 235 and 251 determine elastic moduli, preload, slip friction, contact impulses or oscillation. The spring shapes need no live physics. Two of these mechanisms now use baked MuJoCo motion. See the [three ratchet stops in 240](ratchet-stop-240-review.md) and the [open rope in 278](open-rope-motion.md).

[Focused tests](../tests/springs-catches.test.mjs) check the tongue through 81 snap poses and the six other revised leaves at 121 poses each, including end travel, length, face orientation or edge folding and closure. The existing movement tests also cover the 188 sliding foot and tab, the 247 roll bearing, the 251 jaw clearances, the 267 plate clearance and the elevator trip. A separate 241-pose sweep measured a 0.0026–0.0032 running gap to the 235 lobe, a 0.0040–0.0045 gap to the 247 arm, and originally 1.72 plate pixels above the old 251 bow. The two leaves in pass 128 clear the crossbar by at least 1.42 pixels in a separate 240-pose sweep. The upper-edge check on 186 found a 0.0011–0.0020 model-unit gap at the drop during snap. The two flexing plate meshes retained closed edge pairs at both extremes. These checks concern specific interfaces. Earlier evidence about spring seats, other intersections and mechanism limitations remains in the [status ledger](movement-status.md).

Run the family checks with

```sh
node --test tests/springs-catches.test.mjs tests/movement-{186,188,235,240,247,251,267,278}.test.mjs tests/ratchet-stop-240-working-parts.test.mjs
```
