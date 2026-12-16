import { LITE } from '../core/lite'
import { SparkleCaption } from './sparkle-caption'

/**
 * A hint at the foot of the picture: a sparkle caption (written in with its burst of dust), half again as quick as the
 * film lines, with a fine line sweeping through it as it writes in. No sound.
 * One at a time; the same line is not shown again within `again` seconds (unless asked for every time).
 */
export const HINT = { hold: 3.2, again: 25, dust: 90, size: 0.85, speed: 2, curve: 1.4, lineTime: 1.5, lineLead: 0.2, lineWidth: 4.5, ripple: 7, rippleSize: 0.22 }

export class Hint {
  private cap: SparkleCaption
  private shownAt = new Map<string, number>()
  /** reads each hint aloud as it comes (set by the experience) */
  speak: ((text: string, key?: string) => void) | null = null
  stopSpeaking: (() => void) | null = null
  constructor() {
    this.cap = new SparkleCaption(HINT)
  }
  /** take the hint on screen away now */
  hide() { this.cap.hide(); this.stopSpeaking?.() }
  /** `always`: shown every time it is asked for (no waiting between) */
  /** (set by the experience: true while nothing but the lesson may speak) */
  static blocked: () => boolean = () => false
  show(text: string, always = false, key?: string) {
    if (LITE) return // (a phone: no hints, written or spoken)
    if (SparkleCaption.isBlocked || Hint.blocked()) return // (a film coming or going: no caption, and no voice for it)
    const now = performance.now() / 1000
    if (!always && now - (this.shownAt.get(text) ?? -1e9) < HINT.again) return
    this.shownAt.set(text, now)
    this.cap.show(text)
    this.speak?.(text, key)
  }
}
