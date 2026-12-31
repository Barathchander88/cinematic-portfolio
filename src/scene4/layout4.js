// Scene four's measured geometry — every number read off the supplied
// reference (section 4 image.jpg, 1600x900), which is the source of truth.
// The card sprites and the environment plate are cut from that image by
// tools/extract_s4.py; this module records where each piece goes back.
//
// Coordinates are reference-frame pixels. fitCover() maps the frame onto the
// viewport the way the plate shader does (cover: fill, centre-anchored), so
// the DOM cards and the canvas can never drift apart.

export const FRAME = [1600, 900];

// Slots: a project (content/projects.json) whose id matches a slot is shown
// as that screen; its headline is painted into the sprite, so the project's
// "title" should keep matching the art. Projects without a slot go to the
// "More work" row (boot4.js).
export const CARDS = [
  { id: 'p01_timeless',
    box: [213, 72, 384, 273], depth: 0.45,
    tint: [0.309, 0.334, 0.382] },
  { id: 'p02_game',
    box: [63, 251, 428, 269], depth: 0.25,
    tint: [0.249, 0.267, 0.295] },
  { id: 'p03_build',
    box: [566, 41, 471, 288], depth: 0.6,
    tint: [0.414, 0.291, 0.291] },
  { id: 'p04_driven',
    box: [998, 95, 460, 377], depth: 0.45,
    tint: [0.322, 0.278, 0.261] },
  { id: 'p05_ideas',
    box: [394, 358, 232, 198], depth: 0.8,
    tint: [0.39, 0.303, 0.234] },
  { id: 'p06_sound',
    box: [568, 364, 173, 203], depth: 0.9,
    tint: [0.336, 0.324, 0.333] },
  { id: 'p07_food',
    box: [698, 366, 211, 204], depth: 1.0,
    tint: [0.336, 0.243, 0.217] },
  { id: 'p08_travel',
    box: [844, 370, 195, 206], depth: 0.9,
    tint: [0.26, 0.32, 0.366] },
  { id: 'p09_space',
    box: [988, 364, 231, 208], depth: 0.8,
    tint: [0.336, 0.283, 0.269] },
  { id: 'p10_play',
    box: [1181, 251, 355, 242], depth: 0.3,
    tint: [0.448, 0.305, 0.235] },
  { id: 'p11_cleaner',
    box: [118, 467, 345, 243], depth: 0.1,
    tint: [0.311, 0.339, 0.263] },
  { id: 'p12_steps',
    box: [1139, 478, 325, 234], depth: 0.1,
    tint: [0.31, 0.317, 0.302] },
  // 13 and 14 are additions, not in the reference: a pair standing on the
  // floor either side of the figure (sprites from tools/build_extra_cards.py)
  { id: 'p13_learning',
    box: [482, 588, 214, 181], depth: 0.55,
    tint: [0.33, 0.27, 0.22] },
  { id: 'p14_aqua',
    box: [902, 588, 214, 181], depth: 0.55,
    tint: [0.24, 0.30, 0.38] },
];

// the central figure: crop box in frame px (his lighting is baked in)
export const PERSON = { x: 718, y: 483, w: 160, h: 335 };

// the floor's lit ellipses (centre x, centre y, rx, ry) and the overhead ring,
// used by the live glints the canvas draws over the baked plate
export const FLOOR_OUT = [798, 735, 372, 80];
export const FLOOR_IN = [798, 741, 240, 57];
export const RING = [802, 34, 392, 148];

/** Cover-fit the reference frame onto a viewport. */
export function fitCover(w, h) {
  const s = Math.max(w / FRAME[0], h / FRAME[1]);
  return { s, ox: (w - FRAME[0] * s) / 2, oy: (h - FRAME[1] * s) / 2 };
}

