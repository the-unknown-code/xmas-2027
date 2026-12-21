/**
 * The Willy Wonka trigger's first two rounds (played outside his scene): each right sequence of the three
 * chimes brings up a line of the film at the bottom of the screen — a subtitle that writes itself in, letter
 * by letter out of a blur, in a burst of glittering dust that swirls up round it and drifts away — and,
 * if its clip is there, the line itself spoken. The third round changes the scene, as before.
 *
 * The voice clips are not made here: put them in src/assets/audio/voice/ as `round-1.mp3` and `round-2.mp3`
 * (a file you have the right to use); with none there, the caption and the dust play alone.
 */
export const WONKA_CUE = { lines: ['Hurry, Violet!', 'This way, Grandpa!'], hold: 2.2, dust: 140, size: 1 }

const VOICES = import.meta.glob('../assets/audio/voice/round-*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const voiceUrl = (round: number) => VOICES[`../assets/audio/voice/round-${round}.mp3`]

import { SparkleCaption } from './sparkle-caption'
import { HOUR_MENU } from './hour-menu'
import { CLOCK_LEGEND } from './clock-legend'

/** the Willy Wonka lines: the sparkle caption, in gold and in the lesson's letters (as every other line at the foot) */
export class WonkaCue extends SparkleCaption {
  constructor(onShow?: () => void) { super(WONKA_CUE, onShow); this.root.classList.add('wonka-cue--gold') }
  show(text: string, rounds: [number, number] | null = null) {
    this.root.style.color = '#' + HOUR_MENU.gold.value.getHexString()
    this.root.style.setProperty('--cl-size', `${CLOCK_LEGEND.size}px`)
    super.show(/^[“"]/.test(text) ? text : `“${text}”`, rounds) // (the film's own words: in quotes)
  }
}
