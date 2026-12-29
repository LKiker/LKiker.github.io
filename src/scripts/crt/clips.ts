// clips.ts
// Pictures and videos for each project, shared by the TV and the phone page.
// These are small copies of the project GIFs (about 1 MB in total instead of
// 100 MB). To give a new project a picture, add its id from projects.ts here.
import molecular from '../../assets/crt/molecular-lens.mp4';
import molecularP from '../../assets/crt/molecular-lens-poster.jpg?url';
import ripple from '../../assets/crt/ripple.mp4';
import rippleP from '../../assets/crt/ripple-poster.jpg?url';
import shaders from '../../assets/crt/shaders.mp4';
import shadersP from '../../assets/crt/shaders-poster.jpg?url';
import thisSite from '../../assets/crt/this-site.mp4';
import thisSiteP from '../../assets/crt/this-site-poster.jpg?url';
import apsis from '../../assets/crt/apsis.jpg?url';
import physical from '../../assets/crt/play-physical.jpg?url';
import sump from '../../assets/crt/sump.jpg?url';
import portrait from '../../assets/crt/portrait.jpg?url';

export interface Clip { image: string; video?: string; w: number; h: number }
export const CLIPS: Record<string, Clip> = {
  'apsis': { image: apsis, w: 1100, h: 619 },
  'play-physical': { image: physical, w: 1100, h: 544 },
  'molecular-lens-ar': { video: molecular, image: molecularP, w: 426, h: 240 },
  'ripple-simulation': { video: ripple, image: rippleP, w: 640, h: 360 },
  'unity-urp-shader-showcase': { video: shaders, image: shadersP, w: 480, h: 600 },
  'aquarium filtration system': { image: sump, w: 960, h: 540 },
  'Portfolio site': { video: thisSite, image: thisSiteP, w: 640, h: 528 },
};
export const PORTRAIT = portrait;

/** Project id -> the name used in links, such as #ripple-simulation. */
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Screens that get the simple scrolling page instead of the TV. */
export const PHONE = '(max-width: 640px), (max-height: 480px) and (pointer: coarse)';
