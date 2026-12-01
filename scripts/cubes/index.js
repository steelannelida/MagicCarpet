// The cube registry. Imported by both the UI and the audio worklet, so cube modules must stay DOM-free.
import sequencing from './sequencing/index.js';
import time from './time/index.js';
import oscillators from './oscillators/index.js';
import shapers from './shapers/index.js';
import filters from './filters/index.js';
import envelopes from './envelopes/index.js';
import utility from './utility/index.js';
import notes from './notes/index.js';
import math from './math/index.js';
import routing from './routing/index.js';
import io from './io/index.js';

export const CUBES = [sequencing, time, oscillators, shapers, filters, envelopes, utility, notes, math, routing, io].flat();
export const REGISTRY = Object.fromEntries(CUBES.map(d => [d.type, d]));
