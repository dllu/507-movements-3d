import { sampleHinges } from './hinge-motion.js';

export function spurStopState(motion, time) {
  const {q, v, cycleIndex, cyclePhase} = sampleHinges(motion, time);
  return {
    cycleIndex, cyclePhase,
    wheelAngle: q[0], leftAngle: q[1], rightAngle: q[2],
    wheelAngularSpeed: v[0], leftAngularSpeed: v[1], rightAngularSpeed: v[2],
  };
}
