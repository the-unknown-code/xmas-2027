import type { Part } from './film-reel'

/**
 * The secrets' little icons, in the films' clue style (see ICONS in film-reel.ts): flat, squared strokes and solid
 * plates on the same 64-unit grid, y down — 'p' a plate, 'r' a box (x, y, w, h), 'l' a squared stroke of width w.
 * Draw them with iconGeometry() (3D) or drawIcon() (a 2D canvas).
 */
/** `pts`: its points · `hint`: its riddle for the menu (Santa, mysterious) · `small`: a simpler drawing of it for small sizes (under 40 px), where the full one's fine detail would clog */
type Icon = { id: string; pts: number; hint: string; key: string; name: string; parts: Part[]; small?: Part[]; turn?: number }

const ring = (cx: number, cy: number, r: number, n = 20, a0 = 0, a1 = Math.PI * 2): number[] => {
  const out: number[] = []
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
  return out
}
const disc = (cx: number, cy: number, r: number, n = 18) => ring(cx, cy, r, n).slice(0, -2)
const S = 3 // (the stroke every icon is drawn in)
/** a snake as an S, tail at the bottom, head at the top, thickening toward the head: each band a filled shape along
 *  the curve, the stripes the gaps between them */
const snakeAt = (t: number) => [-12 * Math.sin(t * Math.PI * 2), 25 - 46 * t]
function snakeBands(): Part[] {
  const out: Part[] = [], band = 0.085, gap = 0.04
  for (let t0 = 0; t0 < 0.93; t0 += band + gap) {
    const L: number[] = [], Rr: number[] = []
    for (let k = 0; k <= 6; k++) {
      const t = Math.min(0.93, t0 + (band * k) / 6), [x, y] = snakeAt(t), [x2, y2] = snakeAt(t + 0.01)
      const dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1, hw = 1.4 + t * 4
      L.push(x - (dy / l) * hw, y + (dx / l) * hw); Rr.unshift(x + (dy / l) * hw, y - (dx / l) * hw)
    }
    out.push(['p', [...L, ...Rr], 3]) // (down one side, back up the other)
  }
  return out
}

export const EGG_ICONS: Icon[] = [
  // a small globe on its base, shaken: lines either side
  { id: 'E01', pts: 1, hint: 'Before the world is built, it can already be stirred.', key: 'preloader-shake', name: 'Preloader shake', parts: [['l', ring(0, -4, 13), S, S], ['r', [-10, 10, 20, 6], 3], ['l', [-24, -10, -20, -4, -24, 2], 2.4, 2.4], ['l', [24, -10, 20, -4, 24, 2], 2.4, 2.4]] },
  // a window shaken, an ornament falling from its top
  { id: 'E02', pts: 2, hint: 'Even the frame around you can tremble.', key: 'window-shake', name: 'Window shake', parts: [['l', [-20, -20, 20, -20, 20, 14, -20, 14, -20, -20], S, S], ['l', [0, -20, 0, 14], 2, 2], ['l', [-20, -3, 20, -3], 2, 2], ['p', disc(10, 22, 5), 3], ['l', [-26, -14, -26, 6], 2, 2], ['l', [26, -14, 26, 6], 2, 2]] },
  // the moon on its cord, pulled down
  { id: 'E03', pts: 3, hint: 'Some lights are hung where no one looks. Pull long, and the night comes down.', key: 'moon-pull', name: 'Pulling the moon', parts: [['p', [...ring(0, -8, 15, 16, -Math.PI / 2, Math.PI / 2), ...ring(-7, -8, 13, 16, Math.PI * 0.42, -Math.PI * 0.42)], 3], ['l', [0, -28, 0, -23], 2, 2], ['l', [0, 7, 0, 20], 2, 2], ['p', disc(0, 23, 3.5), 3]] },
  // a bauble on its cord, pulled
  { id: 'E04', pts: 2, hint: 'A thread that gives a little… may give a lot.', key: 'bauble-pull', name: 'Pulling the baubles', parts: [['l', [0, -28, 0, -14], 2, 2], ['r', [-4, -15, 8, 4], 3], ['l', ring(0, -1, 11), S, S], ['l', [-11, -1, 11, -1], 2, 2], ['l', [0, 14, 0, 24], 2, 2], ['l', [-5, 19, 0, 24, 5, 19], 2, 2]] },
  // the globe, cracked
  { id: 'E05', pts: 5, hint: 'Every wall forgets how strong it was, if you wear at it long enough.', key: 'glass-break', name: 'Breaking the glass', parts: [['l', ring(0, -3, 16), S, S], ['r', [-12, 14, 24, 6], 3], ['l', [-6, -18, -2, -8, -9, -2, -1, 4], 2, 2], ['l', [-2, -8, 8, -6], 2, 2]] },
  // the witch's hat, melting into its puddle
  { id: 'E06', pts: 4, hint: 'In the city of green, glass is all that keeps her dry.', key: 'oz-witch', name: 'Oz witch dissolve', parts: [['p', [-12, 2, -6, -10, 0, -18, 8, -26, 4, -16, 6, -6, 12, 2], 3], ['p', [-20, 2, 20, 2, 20, 6, -20, 6], 3], ['p', [-26, 18, -20, 13, 20, 13, 26, 18, 20, 22, -20, 22], 3], ['l', [-10, 6, -10, 11], 2, 2], ['l', [2, 6, 2, 9], 2, 2], ['l', [12, 6, 12, 11], 2, 2]] },
  // the paper frog, carried off by a whirl
  { id: 'E07', pts: 6, hint: 'A paper traveller, a story without end, and a wind that does not ask where.', key: 'frog-to-oz', name: 'The frog goes to Oz', parts: [['p', [-14, 8, 0, -6, 14, 8, 0, 12], 3], ['p', [0, -6, -5, -14, 5, -14], 3], ['l', [-14, 8, -22, 16, -15, 18], 2.4, 2.4], ['l', [14, 8, 22, 16, 15, 18], 2.4, 2.4], ['l', ring(0, -4, 24, 18, Math.PI * 1.08, Math.PI * 1.92), 2, 2], ['p', [22, -14, 26, -6, 18, -8], 3]] },
  // the pirates' flag
  { id: 'E08', pts: 4, hint: 'When the moon and the lamp are both awake, the sea remembers its outlaws.', key: 'pirates', name: 'Lighthouse pirates', parts: [['l', [-16, -24, -16, 26], S, S], ['p', [-14, -22, 20, -22, 16, -12, 20, -2, -14, -2], 3], ['p', disc(3, -13, 5), 4], ['l', [-3, -7, 9, -7], 1.6, 4]] },
  // the owl: its two round eyes, its ear tufts
  { id: 'E09', pts: 2, hint: 'Someone in the trees has been watching you. Return the favour.', key: 'owl', name: 'Owl', parts: [['l', [-16, -14, -12, -24, -6, -16, 6, -16, 12, -24, 16, -14, 16, 12, 0, 22, -16, 12, -16, -14], S, S], ['l', ring(-7, -6, 5.5, 14), 2.4, 2.4], ['l', ring(7, -6, 5.5, 14), 2.4, 2.4], ['p', [-2, 2, 2, 2, 0, 6], 3]] },
  // the dancer: her tutu, her arms up
  { id: 'E10', pts: 3, hint: 'She dances only when the music keeps its time.', key: 'ballerina', name: 'Ballerina', parts: [['p', disc(0, -18, 4), 3], ['l', [0, -13, 0, 4], S, S], ['l', [-14, -20, -6, -10, 6, -10, 14, -20], 2.4, 2.4], ['p', [-18, 4, 18, 4, 10, 10, -10, 10], 3], ['l', [-3, 10, -6, 24], 2.4, 2.4], ['l', [3, 10, 6, 24], 2.4, 2.4]] },
  // a bolt of lightning, two trails of fire under it
  { id: 'E11', pts: 5, hint: 'Hold the turn steady at a certain speed, and the clock forgets what year it is.', key: 'back-to-future', name: 'Back to the future', parts: [['p', [4, -26, -12, 2, -1, 2, -6, 22, 12, -6, 1, -6, 8, -26], 3], ['l', [-24, 26, -12, 14], 2.4, 2.4], ['l', [-14, 26, -2, 14], 2.4, 2.4]] },
  // the top hat, a spark of magic off its brim
  { id: 'E12', pts: 2, hint: 'A hat that falls is never just a hat.', key: 'snowman-magic', name: 'Snowman magic', parts: [['r', [-10, -10, 20, 20], 3], ['r', [-18, 10, 36, 4], 3], ['l', [-10, 4, 10, 4], 2, 4], ['p', [16, -22, 18, -17, 23, -15, 18, -13, 16, -8, 14, -13, 9, -15, 14, -17], 3]] },
  // asleep: Z z z
  { id: 'E13', pts: 2, hint: 'Be still long enough, and someone else will close their eyes.', key: 'snowman-sleep', name: 'Snowman sleep', parts: [['l', [-18, -6, -4, -6, -18, 10, -4, 10], S, S], ['l', [2, -14, 12, -14, 2, -2, 12, -2], 2.4, 2.4], ['l', [16, -24, 23, -24, 16, -16, 23, -16], 2, 2]] },
  // the igloo, its door
  { id: 'E14', pts: 4, hint: 'Wait at her door. She is never far from it.', key: 'ms-claus', name: 'Where is Ms Claus', parts: [['l', [...ring(0, 14, 22, 18, Math.PI, Math.PI * 2), -22, 14], S, S], ['l', [-24, 14, 24, 14], S, S], ['l', [-7, 14, -7, 4, ...ring(0, 4, 7, 8, Math.PI, Math.PI * 2).slice(2), 7, 14], 2.4, 2.4], ['l', [-20, 2, -8, 2], 1.6, 1.6], ['l', [8, 2, 20, 2], 1.6, 1.6], ['l', [-12, -8, 12, -8], 1.6, 1.6]] },
  // the silver bell
  { id: 'E15', pts: 2, hint: 'The third crack sounds different, for those who listen.', key: 'polar-believe', name: 'Polar Express: believe', parts: [['p', [-16, 12, -12, 8, -11, -6, -6, -14, 6, -14, 11, -6, 12, 8, 16, 12], 3], ['p', disc(0, 17, 4), 3], ['l', [0, -14, 0, -20], 2.4, 2.4], ['l', ring(0, -22, 3, 10), 1.6, 1.6]] },
  // the walnut, its seam
  { id: 'E16', pts: 5, hint: 'Ten times is not too many, for something worth finding.', key: 'polar-walnut', name: 'Polar Express: walnut', small: [['l', ring(0, 0, 15, 22).map((v, i) => i % 2 ? v * 1.25 : v), S, S], ['l', [0, -19, -3, -9, 3, 0, -3, 9, 0, 19], 2.6, 2.6]], parts: [['l', ring(0, 0, 15, 22).map((v, i) => i % 2 ? v * 1.25 : v), S, S], ['l', [0, -19, -3, -9, 3, 0, -3, 9, 0, 19], 2, 2], ['l', [-9, -6, -5, -2], 1.6, 1.6], ['l', [9, 6, 5, 2], 1.6, 1.6]] },
  // the conductor's whistle
  { id: 'E17', pts: 1, hint: 'Every journey begins with a hat and a breath.', key: 'polar-whistle', name: 'Polar Express: conductor whistle', parts: [['p', [-22, -4, 2, -4, 2, 4, -22, 4], 3], ['l', ring(10, 4, 10, 18), S, S], ['p', [-6, -4, -2, -10, 2, -4], 3], ['l', [22, -18, 26, -24], 1.6, 1.6], ['l', [16, -18, 16, -26], 1.6, 1.6]] },
  // the paint tin, a drip down its side
  { id: 'E18', pts: 2, hint: 'An empty house still has a few tricks up its sleeve, and a tin of paint.', key: 'home-alone-paint', name: 'Home Alone: paint', parts: [['l', [-14, -10, 14, -10, 14, 20, -14, 20, -14, -10], S, S], ['p', [-14, -12, 14, -12, 14, -4, 4, -4, 4, 6, 0, 8, -4, 6, -4, -4, -14, -4], 3], ['l', ring(0, -14, 14, 12, Math.PI, Math.PI * 2), 1.6, 1.6]] },
  // the tornado: lines narrowing down, a little figure flung off it
  { id: 'E19', pts: 3, hint: 'Small hands, big wind. Hold on to your little men.', key: 'wonka-tornado', name: 'Willy Wonka tornado', parts: [['l', [-20, -20, 20, -20], S, S], ['l', [-14, -12, 14, -12], S, S], ['l', [-8, -4, 10, -4], S, S], ['l', [-4, 4, 6, 4], S, S], ['l', [-1, 12, 3, 12], S, S], ['p', disc(20, 2, 3.5), 3], ['l', [20, 6, 20, 14], 2, 2]] },
  // the combination dial
  { id: 'E20', pts: 6, hint: 'Pure, almost. Then all the way.', key: 'wonka-lock', name: 'Willy Wonka lock combination', parts: [['l', ring(0, 2, 17, 24), S, S], ['p', disc(0, 2, 5), 3], ['l', [0, -15, 0, -10], 2, 2], ['l', [17, 2, 12, 2], 2, 2], ['l', [0, 19, 0, 14], 2, 2], ['l', [-17, 2, -12, 2], 2, 2], ['p', [-3, -24, 3, -24, 0, -19], 3]] },
  // a book falling off its shelf
  { id: 'E21', pts: 3, hint: 'Stamp your foot, and the stories will come looking for you.', key: 'never-books', name: 'NeverEnding: books fall', parts: [['l', [-24, 18, 24, 18], S, S], ['r', [-20, 0, 6, 18], 3], ['r', [-12, 4, 6, 14], 3], ['p', [6, -22, 20, -14, 12, 2, -2, -6], 3], ['l', [22, 2, 22, 12], 2, 2], ['l', [8, 8, 8, 14], 2, 2]] },
  // the hourglass, run out
  { id: 'E22', pts: 3, hint: 'Every dream runs out. Watch the sand to its last grain.', key: 'never-hourglass', name: 'NeverEnding: the hourglass ends', parts: [['r', [-14, -24, 28, 4], 3], ['r', [-14, 20, 28, 4], 3], ['l', [-10, -20, -10, -14, 0, -2, -10, 10, -10, 20], S, S], ['l', [10, -20, 10, -14, 0, -2, 10, 10, 10, 20], S, S], ['p', [-8, 20, 8, 20, 0, 12], 3]] },
  // the spider's web, torn
  { id: 'E23', pts: 3, hint: 'What holds, holds only until it doesn\'t.', key: 'nbc-web', name: 'Nightmare: the web breaks', small: [['l', [0, 0, 0, -24], 2.6, 2.6], ['l', [0, 0, 21, -12], 2.6, 2.6], ['l', [0, 0, 21, 12], 2.6, 2.6], ['l', [0, 0, -21, 12], 2.6, 2.6], ['l', [0, 0, -21, -12], 2.6, 2.6], ['l', [0, -13, 11, -6, 11, 6, 0, 13, -11, 6], 2.6, 2.6]], parts: [['l', [0, 0, 0, -24], 2, 2], ['l', [0, 0, 21, -12], 2, 2], ['l', [0, 0, 21, 12], 2, 2], ['l', [0, 0, -21, 12], 2, 2], ['l', [0, 0, -21, -12], 2, 2], ['l', [0, -12, 10, -6, 10, 6, 0, 12, -10, 6], 2, 2], ['l', [0, -20, 17, -10, 17, 10], 2, 2], ['l', [-17, 10, -17, -10, -6, -16], 2, 2]] },
  // the spider
  { id: 'E24', pts: 2, hint: 'Tug at the one who spins. She has company.', key: 'nbc-spider', name: 'Nightmare: the spiders', parts: [['l', [0, -28, 0, -12], 1.6, 1.6], ['p', disc(0, -6, 6), 3], ['p', disc(0, 6, 9), 3], ...([-1, 1].flatMap((s) => [['l', [s * 6, 0, s * 16, -10, s * 22, -6], 2, 2], ['l', [s * 7, 4, s * 20, 0, s * 25, 6], 2, 2], ['l', [s * 7, 8, s * 19, 10, s * 22, 18], 2, 2], ['l', [s * 5, 12, s * 12, 20, s * 13, 26], 2, 2]]) as Part[])] },
  // a thin man with his tall hat, whirled away
  { id: 'E25', pts: 3, hint: 'In the Nightmare, the wind takes those it likes best.', key: 'nbc-tornado', name: 'Nightmare: the man flies away', turn: -0.5, parts: [['r', [-5, -26, 10, 9], 3], ['r', [-9, -17, 18, 2], 3], ['p', disc(0, -11, 4), 3], ['l', [0, -7, 0, 10], S, S], ['l', [-10, -2, 0, -4, 10, -8], 2, 2], ['l', [0, 10, -6, 24], 2, 2], ['l', [0, 10, 7, 23], 2, 2], ['l', ring(16, 10, 9, 10, -Math.PI * 0.7, Math.PI * 0.4), 1.6, 1.6]] },
  // the lantern, gone out: a curl of smoke
  { id: 'E26', pts: 5, hint: 'When he stops, so should his light.', key: 'nbc-lantern', name: 'Nightmare: the lantern goes out', parts: [['l', [0, -26, 0, -20], 2, 2], ['p', [-10, -14, 0, -20, 10, -14], 3], ['l', [-9, -14, -9, 12, 9, 12, 9, -14], S, S], ['r', [-12, 12, 24, 4], 3], ['l', [0, 4, -3, -2, 3, -6, -2, -11], 1.6, 1.6]] },
  // a sequence typed: three keys
  { id: 'E27', pts: 5, hint: 'Some doors open only to the right words, typed in the dark.', key: 'typed-text', name: 'Text by keyboard', small: [['l', [-26, -9, -10, -9, -10, 7, -26, 7, -26, -9], S, S], ['l', [-8, -9, 8, -9, 8, 7, -8, 7, -8, -9], S, S], ['l', [10, -9, 26, -9, 26, 7, 10, 7, 10, -9], S, S], ['l', [-16, 17, 16, 17], S, S]], parts: [['l', [-26, -8, -10, -8, -10, 8, -26, 8, -26, -8], S, S], ['l', [-8, -8, 8, -8, 8, 8, -8, 8, -8, -8], S, S], ['l', [10, -8, 26, -8, 26, 8, 10, 8, 10, -8], S, S], ['l', [-21, 3, -18, -3, -15, 3], 1.6, 1.6], ['l', [-2, -3, 2, -3, -2, 3, 2, 3], 1.6, 1.6], ['l', [15, -3, 21, 3], 1.6, 1.6], ['l', [21, -3, 15, 3], 1.6, 1.6], ['l', [-14, 18, 14, 18], 2, 2]] },
  // the 3D glasses
  { id: 'E28', pts: 3, hint: 'Shake the world twice and it grows a third dimension.', key: '3d', name: '3D', small: [['l', [-24, -6, -4, -6, -4, 8, -24, 8, -24, -6], S, S], ['l', [4, -6, 24, -6, 24, 8, 4, 8, 4, -6], S, S], ['l', [-4, -2, 4, -2], S, S], ['p', [-24, -6, -4, -6, -4, 8, -24, 8], 3]], parts: [['l', [-24, -6, -4, -6, -4, 8, -24, 8, -24, -6], S, S], ['l', [4, -6, 24, -6, 24, 8, 4, 8, 4, -6], S, S], ['l', [-4, -2, 4, -2], S, S], ['l', [-24, -4, -28, -10], 2, 2], ['l', [24, -4, 28, -10], 2, 2], ['p', [-21, -3, -7, -3, -7, 5, -21, 5], 2], ['l', [7, -3, 21, 5], 1.4, 1.4]] },
  // a QR code
  // (E29: Santa's round nose, a feather tickling it, and the sneeze bursting out)
  { id: 'E29', pts: 4, hint: 'Feathers in the air and a fan to stir them: even Santa\'s nose gives in.', key: 'sneeze', name: 'Home Alone: Santa sneezes', parts: [['p', disc(-5, 0, 12), 3], ['l', [11, -9, 21, -16], S, S], ['l', [13, 1, 25, 1], S, S], ['l', [11, 10, 21, 17], S, S], ['p', [-26, 26, -22, 18, -16, 13, -11, 13, -14, 18, -20, 23], 3], ['l', [-27, 27, -13, 15], 1.5, 1.5]] },
  // the bulb, out: a bolt through it
  { id: 'E30', pts: 4, hint: 'Lightning in a jar is only polite while the jar is whole.', key: 'blackout', name: 'Electrical blackout', parts: [['l', [-6, 10, -8, 4, ...ring(0, -6, 12, 16, Math.PI * 0.8, Math.PI * 2.2).slice(0), 8, 4, 6, 10], S, S], ['r', [-6, 12, 12, 3], 3], ['r', [-5, 17, 10, 3], 3], ['l', [-22, -24, 22, 20], 2.4, 2.4]] },
  // the emerald, cut
  { id: 'E31', pts: 4, hint: 'Greed is just counting to ten in green.', key: 'rich', name: 'I wanna be rich', parts: [['l', [-20, -6, -10, -18, 10, -18, 20, -6, 0, 22, -20, -6], S, S], ['l', [-20, -6, 20, -6], 2, 2], ['l', [-10, -18, -6, -6, 0, 22], 1.6, 1.6], ['l', [10, -18, 6, -6, 0, 22], 1.6, 1.6], ['l', [-6, -6, 0, -18, 6, -6], 1.6, 1.6]] },
  // (E32: the striped snake, coiled as an S, its stripes the gaps between its bands, its head up)
  { id: 'E32', pts: 5, hint: 'Some names are better left unsaid. The crooked house only needs to hear it knocked.', key: 'beetle', name: 'Beetlejuice: three knocks', parts: [...snakeBands(), ['p', disc(0, -23, 7), 3], ['l', [0, -30, 0, -34, -3, -37], 1.4, 1.4], ['l', [0, -34, 3, -37], 1.4, 1.4]] },
  // (E33: the paper frog, folded flat, its crease down the middle, croaking: two little waves of sound)
  { id: 'E33', pts: 2, hint: 'Folded paper has a voice too, if you ask it the right way.', key: 'frog-croak', name: 'The paper frog croaks', parts: [['l', [-16, 8, -9, -6, 9, -6, 16, 8, 7, 17, -7, 17, -16, 8], S, S], ['l', [0, -6, 0, 17], 1.5, 1.5], ['l', [-9, -6, 0, 4, 9, -6], 1.5, 1.5], ['p', disc(-9, -9, 4.5), 3], ['p', disc(9, -9, 4.5), 3], ['l', [-13, 2, -22, -5, -25, -1], S, S], ['l', [13, 2, 22, -5, 25, -1], S, S], ['l', [-16, 8, -26, 15, -17, 22], S, S], ['l', [16, 8, 26, 15, 17, 22], S, S], ['l', ring(0, -12, 13, 10, -Math.PI * 0.72, -Math.PI * 0.28), 2, 2], ['l', ring(0, -12, 19, 12, -Math.PI * 0.68, -Math.PI * 0.32), 2, 2]] },
  // (E34: a Christmas ball afloat, half under, its cap still up, rings spreading on the water round it)
  { id: 'E34', pts: 5, hint: 'When the sea comes ashore, what lies on the floor has nowhere left to stand.', key: 'baubles-sink', name: 'Lighthouse: the baubles float', parts: [['p', [...ring(0, 2, 11, 14, Math.PI, Math.PI * 2), 11, 2], 3], ['r', [-3, -14, 6, 5], 3], ['l', [0, -14, 0, -18], 1.6, 1.6], ['l', [-24, 4, -14, 4], S, S], ['l', [14, 4, 24, 4], S, S], ['l', ring(0, 8, 20, 14, Math.PI * 0.15, Math.PI * 0.85), 1.6, 1.6], ['l', ring(0, 8, 27, 16, Math.PI * 0.2, Math.PI * 0.8), 1.2, 1.2]] },
  // (E35: a painter's palette, its thumb hole, three dabs of paint on it, a brush laid across)
  { id: 'E35', pts: 5, hint: 'Once the rocket is in the moon\'s eye, its ornament carries paint. Pull, and the old film is coloured by hand.', key: 'hand-colour', name: 'Méliès: the print coloured by hand', parts: [['l', ring(0, 2, 22, 24), S, S], ['l', ring(10, 8, 4, 12), 1.6, 1.6], ['p', disc(-10, -4, 4), 3], ['p', disc(0, -9, 3.5), 3], ['p', disc(10, -6, 3), 3], ['p', disc(-12, 8, 3), 3], ['l', [-18, 22, 14, -18], 2, 2], ['p', disc(15, -19, 2.5), 3]] },
]

/** one icon onto a 2D canvas, centred at (x, y), `size` its 64-unit grid's width in pixels. Small (24 px and so on), no
 *  stroke is drawn thinner than `minPx` pixels (so none vanishes), and plates and strokes alike are snapped to the pixel */
export function drawIcon(g: CanvasRenderingContext2D, def: Icon, x: number, y: number, size: number, minPx = 1.5) {
  const k = size / 64
  x = Math.round(x); y = Math.round(y)
  g.save(); g.translate(x, y); if (def.turn) g.rotate(-def.turn); g.scale(k, k)
  g.lineCap = 'square'; g.lineJoin = 'miter'
  for (const part of (size < 40 && def.small) || def.parts) {
    const p = part[1]
    if (part[0] === 'r') { g.fillRect(p[0], p[1], p[2], p[3]); continue }
    g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
    if (part[0] === 'p') { g.closePath(); g.fill() } else { g.lineWidth = Math.max(part[2], minPx / k); g.stroke() }
  }
  g.restore()
}
