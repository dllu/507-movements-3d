# Pass 116 · Pump water, 448–456

GPT-6.3 Astra reviewed the nine source engravings and captions alongside the production browser cutaways. The original site marked the animated tab unavailable for each. I checked the original view, a second face view and two oblique views from opposite sides at four playback times in Chrome with SwiftShader. I also checked the previous pass 88, 101, 104, 109 and 110 findings. These pumps use scripted motion throughout. None uses production MuJoCo.

## Changes

- [448](https://507movements.com/mm_448.html) had daylight around the spout where a large rectangular window met a round pipe. A round socket within the pipe wall now takes a short straight reach before the bend. The water level covers the flowing core. The outlet still runs only on the upstroke.
- [449](https://507movements.com/mm_449.html) had a dry space under the closed head and a narrow column on a different path from the elbow. The primed fill reaches the cover and follows the elbow, expanded valve housing, small seat bore and rising main.
- Both lift pumps carry the lower chamber's water up through the actual bucket bore to its flap. The upper water follows the step around the seat. The moving ends update existing position buffers. The head no longer needs a fresh geometry each frame.
- [450](https://507movements.com/mm_450.html) and [451](https://507movements.com/mm_451.html) have fitted delivery elbows and check passages. The latter starts half a cycle ahead, with its delivery check open. The air vessel's changing inventory starts above the check, excluding the permanently full inlet. The side outlet carries the steady flow. The central alternative remains a standing column.
- All four suction tapers continue through the seat bore. Submerged streaks follow piston displacement while the relevant check is open. The side branches begin on the cylinder radius. Small offsets from metal and cut faces prevent flicker.

## Other pumps reviewed

[452](https://507movements.com/mm_452.html) shows the alternating diagonal valves and two full passages. [453](https://507movements.com/mm_453.html) shows opposed bellows and a common suction channel. [454](https://507movements.com/mm_454.html) retains the moving water boundary under the diaphragm. [455](https://507movements.com/mm_455.html) retains its primed annulus and changing recesses. [456](https://507movements.com/mm_456.html) retains its eccentric working chamber and continuous pour. The whole outer pipes obscure part of the flow on the two rotary pumps. No additional pump-specific geometry changes here.

## Checks and limits

`tests/p116-pump-water.test.mjs` samples 33 piston poses, checks the water extents against the moving parts, checks geometry reuse and verifies that the streaks stop and advance on the correct halves of each stroke. It also samples the water against actual pipe, valve and seat triangles, including the live 448 spill. The movement tests, family solid checks and pass 88 coincident-face screen supplement these checks.

The water is a visual reconstruction of primed operation. The levels, radial offsets and texture speeds are inferred. Water at a hinged flap is bounded by the fixed seat and can occupy the space swept by the flap. Junctions and the standing dip tube are separate surfaces. The tests sample selected contacts and do not prove a sealed manifold. Priming, leakage, pressure losses, free-surface transients and fluid-driven valve dynamics remain unsolved.
