/**
 * Each film's title in a face of its own — open-licence fonts (SIL OFL 1.1, see public/fonts/films/OFL.txt),
 * each cut down to only the letters of its own title (2–18 KB, about 42 KB for all) and served with the site:
 * nothing fetched from anyone else, nothing loaded until the browser is idle, never in the way of a frame.
 */
export const FILM_FONT = { on: true, caps: false }

/** (which face each film's title is set in — none of them its film's own lettering, only its era and mood) */
export const FILM_FACES: Record<string, string> = {
  emerald: 'Limelight', polar: 'Alfa Slab One', homealone: 'Gochi Hand', wonka: 'Shrikhand',
  neverending: 'Pirata One', nightmare: 'Griffy', rocket: 'Rye',
}

export class FilmFonts {
  private static ready: Promise<void> | null = null
  /** every face loaded (or failed: its title falls back to the house serif) */
  static loaded = false

  static load(): Promise<void> {
    return (this.ready ??= Promise.all(Object.keys(FILM_FACES).map(async (s) => {
      try {
        const f = new FontFace(`film-${s}`, `url(${import.meta.env.BASE_URL}fonts/films/${s}.woff2) format('woff2')`)
        await f.load(); document.fonts.add(f)
      } catch { /* (the house serif, then) */ }
    })).then(() => { this.loaded = true }))
  }

  /** the face to put first for this film's title ('' = the house serif alone) */
  static face(scene: string | undefined) { return FILM_FONT.on && this.loaded && scene && FILM_FACES[scene] ? `"film-${scene}", ` : '' }
}
