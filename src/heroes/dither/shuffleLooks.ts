import type { DitherConfigSnapshot } from "./ditherStore";

/** Authored looks Shuffle can land on: the three templates as authored, and
 *  configs pasted from the Design Panel's Copy. Shuffle picks one of these
 *  about one press in three (see DitherPanel's shuffle); the rest of the time
 *  it builds a new look. Add a look by pasting a copied config as a new
 *  `config` entry; a short `name` helps when reading this list. */
export type ShuffleLook = { name: string } & ({ template: string } | { config: DitherConfigSnapshot });

export const shuffleLooks: ShuffleLook[] = [
  { name: "Full Bleed, as authored", template: "full-bleed" },
  { name: "Problem, as authored", template: "problem" },
  { name: "Fine Grain, as authored", template: "fine-grain" },
  {
    name: "Problem · green terminal, pink warp",
    config: {
      activeTemplate: "problem",
      initialState: "fix",
      activeScene: "error-sweep",
      palette: "signal",
      typePair: "terminal",
      composition: { mode: "centered" },
      copyVariant: "ship-it",
      shader: {
        colorBack: "#0A1714",
        alphaLayers: [
          { color: "#2DD4A8", opacity: 0.9, shape: "wave" },
          { color: "#3ECF8E", opacity: 0.7, shape: "wave" },
          { color: "#1A8A70", opacity: 0.55, shape: "simplex" },
        ],
        type: "8x8", size: 16, colorCycleSpeed: 0.15, alphaSpread: 0.04, speed: 0.12, scale: 1.25, rotation: 8,
      },
      edge: {
        mode: "dissolve", position: 62, dissolveDepth: 2, dissolveSeed: 1, shaderExtend: 160,
        textBlendMotion: 1, textBlendSpeed: 0.33, textRectMode: "lines", fullPadding: 8, topInset: 0,
      },
      hover: {
        enabled: true, mode: "hover",
        hoverLayers: [
          { color: "#E6307A", opacity: 0.9, shape: "warp" },
          { color: "#FF6B2B", opacity: 0.7, shape: "warp" },
          { color: "#FF3366", opacity: 0.55, shape: "dots" },
        ],
        radius: 220, warpRotate: 35, warpRound: 0.2, warpScale: 1, warpJitter: 0.6, warpErrorText: true,
      },
      pixelGrid: { enabled: true, cell: 72, divisions: 3, gap: 10, radius: 0, snap: false },
      animation: {
        playing: true, speed: 0.5, driftY: 0, driftX: 0, rotationDrift: 0.3, pulseAmount: 0.035, pulseSpeed: 0.18,
        scanMode: "oscillate", scanAmplitude: 0.35, scanSpeed: 0.08, scanAngle: 30,
        waveAmplitude: 0.18, waveSpeed: 0.1, waveAngle: 90, loopBreak: "none", loopBreakAmount: 0.5,
        tileDisplay: "color", tileSizeSpread: 0.6, tileSizeSpeed: 0.13, tileSizeNoise: 1.15, tileSizeContrast: 0,
      },
      layout: { headlineCols: 8, responseCols: 4, gutter: 55, showBaselines: false, showGuides: false, showBoxes: false, ctaAlign: "first" },
      button: { radius: 999, uppercase: true },
    },
  },
  {
    name: "Fine Grain · Ultra lime dots, violet bubble",
    config: {
      activeTemplate: "fine-grain",
      initialState: "fix",
      activeScene: null,
      palette: "ultra",
      typePair: "soft",
      composition: { mode: "centered" },
      copyVariant: "ship-it",
      shader: {
        colorBack: "#0E0A16",
        alphaLayers: [
          { color: "#C6F432", opacity: 0.9, shape: "dots" },
          { color: "#7FE06A", opacity: 0.7, shape: "dots" },
          { color: "#3FAF5A", opacity: 0.55, shape: "simplex" },
        ],
        type: "8x8", size: 1, colorCycleSpeed: 0.12, alphaSpread: 0.04, speed: 0.1, scale: 1.75, rotation: 8,
      },
      edge: {
        mode: "dissolve", position: 62, dissolveDepth: 2, dissolveSeed: 1, shaderExtend: 160,
        textBlendMotion: 1, textBlendSpeed: 0.33, textRectMode: "lines", fullPadding: 8, topInset: 0,
      },
      hover: {
        enabled: true, mode: "hover",
        hoverLayers: [
          { color: "#B04BFF", opacity: 0.9, shape: "swirl" },
          { color: "#FF4FD8", opacity: 0.7, shape: "swirl" },
          { color: "#7A2CFF", opacity: 0.55, shape: "ripple" },
        ],
        radius: 300, warpRotate: 35, warpRound: 1, warpScale: 1, warpJitter: 1.5, warpErrorText: true,
      },
      pixelGrid: { enabled: false, cell: 96, divisions: 4, gap: 6, radius: 40, snap: false },
      animation: {
        playing: true, speed: 0.5, driftY: 0, driftX: 0.05, rotationDrift: 0.6, pulseAmount: 0.02, pulseSpeed: 0.12,
        scanMode: "continuous", scanAmplitude: 0.6, scanSpeed: 0.06, scanAngle: 0,
        waveAmplitude: 0, waveSpeed: 0.08, waveAngle: 0, loopBreak: "rotate", loopBreakAmount: 1.3,
        tileDisplay: "color", tileSizeSpread: 0.5, tileSizeSpeed: 0.11, tileSizeNoise: 1.7, tileSizeContrast: 0,
      },
      layout: { headlineCols: 8, responseCols: 4, gutter: 55, showBaselines: false, showGuides: false, showBoxes: false, ctaAlign: "first" },
      button: { radius: 12, uppercase: false },
    },
  },
];
