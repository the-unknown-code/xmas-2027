import linkedinIcon from '../assets/icons/linkedin.webp'
import xIcon from '../assets/icons/x.webp'
import muzliIcon from '../assets/icons/muzli.webp'

/**
 * The about sign's links: LinkedIn, X and Muzli icons (white marks; src/assets/icons), breathed on
 * the glass under the sign's words, as the words are (see GlassLesson). A press on one opens it (Experience takes the
 * press before anything else sees it).
 */
export const ABOUT_LINKS = {
  linkedin: 'https://www.linkedin.com/in/andreagiuffrida',
  x: 'https://x.com/unkn0wn_coder',
  muzli: 'https://me.muz.li/unknown',
  /** icon size, gap between them, and space above them (all × the words' letter size) */
  size: 0.75,
  gap: 0.7,
  above: 0.35,
}

const load = (src: string) => { const i = new Image(); i.src = src; return i }
const IMGS = { linkedin: load(linkedinIcon), x: load(xIcon), muzli: load(muzliIcon) }

/** the icons, as the glass's lettering wants them */
export function aboutIcons() {
  return (Object.keys(IMGS) as (keyof typeof IMGS)[]).map((k) => ({ img: IMGS[k], href: ABOUT_LINKS[k] }))
}
