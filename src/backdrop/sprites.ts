/**
 * The films' backdrops, built from sprite sheets: silhouettes cut from contact sheets — ten a film — all packed into
 * one texture (film-sprites.ktx2; made by tools/film-atlas.py from the films' sheets in art/textures/). Each piece knows its kind,
 * which sets how big it stands and how far back (and so how pale) it goes; every piece stands with the ground
 * line of its picture (`foot`) on the snow. Every time a film's scene appears a new backdrop is drawn from its set.
 */
/** [kind, u, v (bottom), w, h in the atlas, width / height, foot: how far up the sprite its ground line is] */
type Sprite = [string, number, number, number, number, number, number]
type Range = { h: [number, number]; d: [number, number] }
/**
 * One scale for every film's atlas: each kind belongs to a tier, the same for all of them (a tree in Oz is as tall
 * as one in Willy Wonka's land). `h` is its height at ×1 (screen heights); the tier also says which of the
 * backdrop's three layers it stands in: far kinds at the back, middle ones in the middle, low and near ones in front.
 */
type Layer = 'front' | 'mid' | 'bg'
const TIER: Record<'far' | 'mid' | 'low' | 'near', Range & { layer: Layer }> = {
  far: { h: [0.16, 0.2], d: [0, 1], layer: 'bg' },
  mid: { h: [0.14, 0.18], d: [0, 1], layer: 'mid' },
  low: { h: [0.12, 0.15], d: [0, 1], layer: 'front' },
  near: { h: [0.09, 0.12], d: [0, 1], layer: 'front' },
}
/**
 * The backdrop's three layers, front to back: the size range of their pieces (× their kind's height) and their tone
 * (0 black … 1 the mist). The front is darkest — but every layer is paler than the farthest sequoias, which stand in
 * front of them all; within a layer the bigger pieces stand a little farther back, a little paler.
 */
export const SPRITE_LAYERS: Record<Layer, { from: number; to: number; tone: number }> = {
  front: { from: 0.5, to: 1, tone: 0.8 },
  mid: { from: 0.75, to: 1.76, tone: 0.87 },
  bg: { from: 1.5, to: 3, tone: 0.94 },
}
export type SpriteSet = {
  texture: string
  sprites: Sprite[]
  kinds: Record<string, Range & { layer: Layer }>
  /** how a backdrop is made up: groups of kinds, each with its share of the pieces (far groups first) */
  mix: { kinds: string[]; share: number; max?: number }[]
  /** the set's own scale on top of everything else (1 = as the other films) */
  scale?: number
  /** the set's own tones, front / middle / back (0 black … 1 the mist) — used as they are, not held paler than the trees */
  tone?: { front: number; mid: number; bg: number }
}

const WONKA: Sprite[] = [
  ["tree", 0.19946, 0.37952, 0.03076, 0.15837, 0.45, 0.0],
  ["tree", 0.55957, 0.39310, 0.04541, 0.14480, 0.727, 0.0039],
  ["tree", 0.73267, 0.39706, 0.05298, 0.14084, 0.871, 0.0],
  ["tree", 0.58667, 0.23360, 0.05811, 0.12500, 1.077, 0.0045],
  ["lolli", 0.61279, 0.39310, 0.02979, 0.14480, 0.477, 0.0],
  ["mush", 0.35596, 0.38971, 0.03369, 0.14819, 0.527, 0.0],
  ["mush", 0.25293, 0.09559, 0.05811, 0.10464, 1.286, 0.0378],
  ["stalk", 0.23804, 0.37952, 0.04224, 0.15837, 0.618, 0.0],
  ["bush", 0.17871, 0.09276, 0.06641, 0.10747, 1.432, 0.06],
  ["bush", 0.00000, 0.00000, 0.05762, 0.07183, 1.858, 0.0157],
]
const OZ: Sprite[] = [
  ["castle", 0.54053, 0.57183, 0.03467, 0.18382, 0.437, 0.06],
  ["tree", 0.61523, 0.79581, 0.06030, 0.20419, 0.684, 0.0499],
  ["tree", 0.76880, 0.59333, 0.06323, 0.16233, 0.902, 0.06],
  ["house", 0.89380, 0.79921, 0.06079, 0.20079, 0.701, 0.06],
  ["house", 0.54468, 0.10294, 0.06592, 0.09729, 1.57, 0.0],
  ["gate", 0.82275, 0.79751, 0.06323, 0.20249, 0.723, 0.06],
  ["lamp", 0.52075, 0.39197, 0.03101, 0.14593, 0.492, 0.0],
  ["fence", 0.83984, 0.11652, 0.06592, 0.08371, 1.824, 0.06],
  ["flower", 0.74170, 0.58880, 0.01929, 0.16686, 0.268, 0.0],
  ["flower", 0.16431, 0.22002, 0.03149, 0.13857, 0.527, 0.0],
]

const POLAR: Sprite[] = [
  ["train", 0.61841, 0.10690, 0.11890, 0.09333, 2.952, 0.06],
  ["building", 0.22900, 0.56391, 0.05884, 0.19174, 0.711, 0.0236],
  ["building", 0.61401, 0.57975, 0.11987, 0.17590, 1.579, 0.0257],
  ["tower", 0.58301, 0.57579, 0.02319, 0.17986, 0.299, 0.0472],
  ["tower", 0.47388, 0.57014, 0.05884, 0.18552, 0.735, 0.0244],
  ["house", 0.13770, 0.55656, 0.03613, 0.19910, 0.42, 0.0341],
  ["arch", 0.46851, 0.39027, 0.04443, 0.14762, 0.697, 0.0498],
  ["xtree", 0.00000, 0.55600, 0.05322, 0.19966, 0.618, 0.06],
  ["toy", 0.56128, 0.23020, 0.01758, 0.12839, 0.317, 0.06],
  ["small", 0.43994, 0.22738, 0.02930, 0.13122, 0.517, 0.06],
]

const MELIES: Sprite[] = [
  ["rock", 0.47705, 0.22907, 0.07642, 0.12952, 1.367, 0.0437],
  ["rock", 0.91357, 0.11878, 0.07446, 0.08145, 2.118, 0.0556],
  ["rock", 0.40063, 0.03281, 0.08301, 0.03903, 4.928, 0.06],
  ["tree", 0.14478, 0.37896, 0.04688, 0.15894, 0.683, 0.06],
  ["tree", 0.65039, 0.39536, 0.07446, 0.14253, 1.21, 0.06],
  ["tree", 0.74512, 0.11143, 0.08691, 0.08880, 2.268, 0.06],
  ["mush", 0.33936, 0.56505, 0.02515, 0.19061, 0.306, 0.0356],
  ["mush", 0.39746, 0.38971, 0.06323, 0.14819, 0.989, 0.042],
  ["plant", 0.29565, 0.56448, 0.03589, 0.19118, 0.435, 0.06],
  ["plant", 0.28809, 0.38688, 0.06006, 0.15102, 0.921, 0.06],
]

const NEVERENDING: Sprite[] = [
  ["tower", 0.18164, 0.56278, 0.03955, 0.19287, 0.475, 0.0235],
  ["tower", 0.08984, 0.09106, 0.08105, 0.10916, 1.72, 0.0415],
  ["rock", 0.40845, 0.22229, 0.02368, 0.13631, 0.402, 0.06],
  ["rock", 0.00000, 0.08993, 0.08203, 0.11029, 1.723, 0.06],
  ["rock", 0.30542, 0.00905, 0.08740, 0.06278, 3.225, 0.06],
  ["tree", 0.20361, 0.22002, 0.03833, 0.13857, 0.641, 0.049],
  ["tree", 0.31885, 0.22059, 0.08179, 0.13801, 1.373, 0.06],
  ["tree", 0.06543, 0.00000, 0.08618, 0.07183, 2.78, 0.06],
  ["plant", 0.24976, 0.22002, 0.06128, 0.13857, 1.024, 0.06],
  ["plant", 0.44800, 0.09955, 0.08887, 0.10068, 2.045, 0.06],
]

/** the Old West (the time jump, 88): desert mesas, buttes and arches; a frontier town — saloons, a church, a barn, a water
 *  tower (western-sprites.png, 4096 × 2048: each piece at the full size it was drawn, so none is blown up and blurred) */
const WESTERN: Sprite[] = [
  ["rock", 0.68335, 0.79695, 0.13159, 0.20305, 1.501, 0.01],
  ["rock", 0.15942, 0.00622, 0.13818, 0.06561, 4.879, 0.01],
  ["arch", 0.80981, 0.23925, 0.12378, 0.11934, 2.403, 0.01],
  ["building", 0.37231, 0.56787, 0.09375, 0.18778, 1.157, 0.01],
  ["building", 0.37769, 0.78676, 0.13892, 0.21324, 1.509, 0.01],
  ["building", 0.83984, 0.59389, 0.12793, 0.16176, 1.832, 0.01],
  ["building", 0.65259, 0.23756, 0.14941, 0.12104, 2.86, 0.01],
  ["church", 0.52441, 0.78733, 0.08301, 0.21267, 0.904, 0.01],
  ["barn", 0.00000, 0.37670, 0.13696, 0.16120, 1.968, 0.01],
  ["tower", 0.06104, 0.55600, 0.06885, 0.19966, 0.799, 0.01],
]

/** Halloween town (nightmare-sprites.png, 4096 × 2048): spiral hills curled at the top, hills breaking like waves,
 *  spiky spires, crooked rock towers, arches and ledges; the graveyard — graves, crosses, angels, crypts, gates and
 *  fences; and the street — curled lamps and props (a cauldron, a bench, a bell, a cart…) — black silhouettes */
export const NIGHTMARE_HILLS: Sprite[] = [
  ["spiral", 0.00000, 0.77376, 0.10327, 0.22624, 1.058, 0.01],
  ["curl", 0.11108, 0.77376, 0.07861, 0.22624, 0.805, 0.01],
  ["curl", 0.31885, 0.09559, 0.12134, 0.10464, 2.686, 0.01],
  ["spire", 0.19751, 0.77376, 0.10815, 0.22624, 1.107, 0.01],
  ["tower", 0.31348, 0.77376, 0.05640, 0.22624, 0.578, 0.01],
  ["grave", 0.79346, 0.39762, 0.04785, 0.14027, 0.79, 0.01],
  ["grave", 0.84912, 0.39762, 0.07788, 0.14027, 1.286, 0.01],
  ["crypt", 0.11279, 0.21889, 0.04370, 0.13971, 0.725, 0.01],
  ["fence", 0.00000, 0.21833, 0.08228, 0.14027, 1.359, 0.01],
  ["lamp", 0.09009, 0.21833, 0.01489, 0.14027, 0.246, 0.01],
]

export const SPRITE_SETS: Record<'wonka' | 'oz' | 'polar' | 'melies' | 'neverending' | 'western' | 'nightmare', SpriteSet> = {
  // Willy Wonka's candy land: trees tall and far, lollipops and mushrooms in the middle, stalks and bushes small and near
  wonka: {
    texture: 'film-sprites', sprites: WONKA,
    kinds: { tree: TIER.far, lolli: TIER.mid, mush: TIER.mid, stalk: TIER.low, bush: TIER.near },
    mix: [{ kinds: ['tree'], share: 0.4 }, { kinds: ['lolli', 'mush'], share: 0.35 }, { kinds: ['bush', 'stalk'], share: 0.25 }],
  },
  // the Land of Oz, darkly: a witch's castle far off, gnarled trees, crooked cottages, gates and arches and lamps
  // in the middle distance, and near, fences, a well, a signpost, thorns and the poppies and flowers of its fields
  oz: {
    texture: 'film-sprites', sprites: OZ,
    kinds: {
      castle: TIER.far, tree: TIER.far,
      house: TIER.mid, arch: TIER.mid, gate: TIER.mid, lamp: TIER.mid, vine: TIER.mid,
      stump: TIER.low, rock: TIER.low, well: TIER.low, sign: TIER.low, fence: TIER.low, bridge: TIER.low,
      bush: TIER.near, flower: TIER.near,
    },
    mix: [
      { kinds: ['castle'], share: 0.08, max: 1 }, { kinds: ['tree'], share: 0.25 },
      { kinds: ['house', 'arch', 'gate', 'lamp', 'vine'], share: 0.3 },
      { kinds: ['stump', 'rock', 'well', 'sign', 'fence', 'bridge'], share: 0.17 }, { kinds: ['bush', 'flower'], share: 0.2 },
    ],
  },
  // the Polar Express's North Pole: the town far off — the station, clock towers, chimneys, crooked elves' houses,
  // a train — in the middle arches, trees, engine parts; in front the toys and the little things of Christmas
  polar: {
    texture: 'film-sprites', sprites: POLAR,
    kinds: {
      train: TIER.far, building: TIER.far, tower: TIER.far,
      house: TIER.mid, arch: TIER.mid, xtree: TIER.mid, part: TIER.mid,
      toy: TIER.low, lamp: TIER.low, small: TIER.near,
    },
    mix: [
      { kinds: ['train'], share: 0.08, max: 1 }, { kinds: ['building', 'tower'], share: 0.32 },
      { kinds: ['house', 'arch', 'xtree', 'part'], share: 0.3 }, { kinds: ['toy', 'lamp', 'small'], share: 0.3 },
    ],
  },
  // Méliès' moon: crags, crescents and wave rocks far off, curling trees and creature plants in the middle,
  // little stalks and the giant mushrooms in front
  melies: {
    texture: 'film-sprites', sprites: MELIES,
    kinds: { rock: TIER.far, tree: TIER.mid, mush: TIER.low, plant: TIER.near },
    mix: [{ kinds: ['rock'], share: 0.35 }, { kinds: ['tree'], share: 0.3 }, { kinds: ['mush', 'plant'], share: 0.35 }],
  },
  // Fantasia: the Ivory Tower and its spires and domes far off, wave-carved crags and arches of stone, the twisted
  // trees of the Swamp of Sadness and its reeds, thorns and tendrils near
  neverending: {
    texture: 'film-sprites', sprites: NEVERENDING,
    kinds: { tower: TIER.far, rock: TIER.far, tree: TIER.mid, plant: TIER.near },
    mix: [{ kinds: ['tower'], share: 0.2, max: 2 }, { kinds: ['rock'], share: 0.3 }, { kinds: ['tree'], share: 0.3 }, { kinds: ['plant'], share: 0.2 }],
  },
  // the Old West, where the time jump lands: mesas, buttes and arches of the desert far off, the frontier town in the
  // middle — saloons, a church, a barn — and in front a water tower and a tumbledown shack
  western: {
    texture: 'film-sprites', sprites: WESTERN,
    // (weighted: the desert a calm line of mesas behind, not too big; a handful of the town's buildings in the middle;
    // one water tower or shack at most in front)
    kinds: {
      rock: { h: [0.06, 0.08], d: [0, 1], layer: 'bg' }, arch: { h: [0.06, 0.075], d: [0, 1], layer: 'bg' },
      building: { h: [0.12, 0.15], d: [0, 1], layer: 'mid' }, church: { h: [0.14, 0.16], d: [0, 1], layer: 'mid' }, barn: { h: [0.11, 0.13], d: [0, 1], layer: 'mid' },
      tower: { h: [0.16, 0.19], d: [0, 1], layer: 'front' }, shack: { h: [0.12, 0.15], d: [0, 1], layer: 'front' },
    },
    // (the desert a few low mesas, a water tower or shack, and the rest the town: the last group takes what is left)
    mix: [{ kinds: ['rock', 'arch'], share: 0.3, max: 4 }, { kinds: ['tower', 'shack'], share: 0.12, max: 2 }, { kinds: ['building', 'church', 'barn'], share: 0.58 }],
    scale: 0.5,
    tone: { front: 0.35, mid: 0.5, bg: 0.68 },
  },
  // Halloween town, behind the pumpkin: a spiral hill or two standing up big in the middle distance, hills curling over
  // like waves round them, spires and crooked towers far off, low arches and ledges in front
  nightmare: {
    texture: 'film-sprites', sprites: NIGHTMARE_HILLS,
    // (the hills big and far behind, a spiral hill or two standing up among them; the graveyard in the middle; a lamp,
    // a gate or a prop or two in front)
    kinds: {
      spire: { h: [0.1, 0.14], d: [0, 1], layer: 'bg' }, tower: { h: [0.12, 0.16], d: [0, 1], layer: 'bg' },
      spiral: { h: [0.2, 0.26], d: [0, 1], layer: 'bg' }, curl: { h: [0.13, 0.18], d: [0, 1], layer: 'bg' },
      arch: { h: [0.08, 0.1], d: [0, 1], layer: 'bg' }, ledge: { h: [0.07, 0.09], d: [0, 1], layer: 'bg' },
      grave: { h: [0.07, 0.1], d: [0, 1], layer: 'mid' }, crypt: { h: [0.11, 0.14], d: [0, 1], layer: 'mid' },
      fence: { h: [0.07, 0.09], d: [0, 1], layer: 'front' }, lamp: { h: [0.16, 0.2], d: [0, 1], layer: 'front' }, prop: { h: [0.06, 0.09], d: [0, 1], layer: 'front' },
    },
    mix: [{ kinds: ['spiral'], share: 0.15, max: 2 }, { kinds: ['curl', 'spire', 'tower', 'arch', 'ledge'], share: 0.3 }, { kinds: ['fence', 'lamp', 'prop'], share: 0.17, max: 2 }, { kinds: ['grave', 'crypt'], share: 0.38 }],
    scale: 1.1,
    tone: { front: 0.05, mid: 0.18, bg: 0.4 },
  },
}
export type SpriteSetName = keyof typeof SPRITE_SETS

export const SPRITE_SLOTS = 12
/** for every film's backdrop: overall size, how far feet sink in the snow, the clear middle */
export const WONKA_SPRITES = { scale: 1, sink: 0.012, gap: 0.2 }
export type Placed = { i: number; x: number; foot: number; h: number; w: number; tone: number; d: number }

/** a new backdrop from a set: 8 to 12 pieces, mixed by kind, spread across the width (far ones painted first) */
export function layoutSprites(set: SpriteSet, aspect: number, r = Math.random): Placed[] {
  const n = 8 + Math.floor(r() * 5)
  const pick = (kinds: string[], k: number) => {
    const pool = set.sprites.map((s, i) => [s, i] as const).filter(([s]) => kinds.includes(s[0])).map(([, i]) => i)
    const out: number[] = []
    // (each piece once before any comes again — ten pieces a film, so a kind can run out; then it comes round again,
    // flipped and sized anew)
    let left = [...pool]
    while (out.length < k && pool.length) { if (!left.length) left = [...pool]; out.push(left.splice(Math.floor(r() * left.length), 1)[0]) }
    return out
  }
  const ids: number[] = []
  set.mix.forEach((g, gi) => {
    const want = gi === set.mix.length - 1 ? n - ids.length : Math.min(g.max ?? 99, Math.max(1, Math.round(n * g.share)))
    ids.push(...pick(g.kinds, Math.max(0, want)))
  })
  // slots across the width, a little clear of the very middle (the globe hides it), handed out at random
  const S = WONKA_SPRITES, half = aspect / 2 - 0.04
  const xs = ids.map((_, k) => {
    const t = (k + 0.5) / ids.length * 2 - 1
    return Math.sign(t) * (S.gap + Math.abs(t) * (half - S.gap)) + (r() - 0.5) * 0.06
  }).sort(() => r() - 0.5)
  const lerp = (a: [number, number], k: number) => a[0] + (a[1] - a[0]) * k
  return ids.map((i, k) => {
    const [kind, , , , , a, foot] = set.sprites[i], K = set.kinds[kind]
    // its layer, and a random size in that layer's range: the bigger, the farther back (and paler) within the layer
    const li = ['front', 'mid', 'bg'].indexOf(K.layer), Ly = SPRITE_LAYERS[K.layer]
    const sk = r(), size = Ly.from + (Math.max(Ly.from, Ly.to) - Ly.from) * sk
    const d = (li + sk * 0.9) / 3
    const h = lerp(K.h, r()) * S.scale * size * (set.scale ?? 1)
    return { i, x: xs[k], foot, h, w: h * a * (r() < 0.5 ? -1 : 1), tone: Math.min(0.98, (set.tone ? set.tone[K.layer] : Ly.tone) + sk * 0.03), d }
  }).sort((p, q) => q.d - p.d)
}
