// Colour-vision simulation in linear sRGB. Machado, Oliveira & Fernandes (2009):
// severity 0.6 for the anomalies, 1.0 for the -opias. Achromat types use luminance.
import { linearToOklab, mapToGamut, oklabToLinear } from './color.js';

const Y = [0.2126, 0.7152, 0.0722];
const grey = (s) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => s * Y[j] + (i === j ? 1 - s : 0)));

export const VISION = [
  { id: 'normal', label: 'Default', m: null },
  { id: 'protanomaly', label: 'Protanomaly', m: [[0.38545, 0.769005, -0.154455], [0.100526, 0.829802, 0.069673], [-0.007442, -0.02219, 1.029632]] },
  { id: 'deuteranomaly', label: 'Deuteranomaly', m: [[0.498864, 0.674741, -0.173604], [0.205199, 0.754872, 0.039929], [-0.011131, 0.030969, 0.980162]] },
  { id: 'tritanomaly', label: 'Tritanomaly', m: [[1.104996, -0.046633, -0.058363], [-0.032137, 0.971635, 0.060503], [0.001336, 0.317922, 0.680742]] },
  { id: 'achromatomaly', label: 'Achromatomaly', m: grey(0.6) },
  { id: 'protanopia', label: 'Protanopia', m: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]] },
  { id: 'deuteranopia', label: 'Deuteranopia', m: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]] },
  { id: 'tritanopia', label: 'Tritanopia', m: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] },
  { id: 'achromatopsia', label: 'Achromatopsia', m: grey(1) },
];
const BY_ID = Object.fromEntries(VISION.map((v) => [v.id, v]));

/** OKLab in, OKLab out. Simulation is defined for sRGB, so the fallback colour is used. */
export function simulate(lab, id) {
  const v = BY_ID[id];
  if (!v || !v.m) return lab;
  const rgb = oklabToLinear(mapToGamut(lab)).map((c) => Math.max(0, Math.min(1, c)));
  return linearToOklab(v.m.map((r) => Math.max(0, Math.min(1, r[0] * rgb[0] + r[1] * rgb[1] + r[2] * rgb[2]))));
}
