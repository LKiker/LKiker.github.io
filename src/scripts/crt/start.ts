// start.ts
// Decides which version to run. Phones never download the TV code.
import { PHONE } from './clips';
import { playClips } from './clips-play';

const phone = matchMedia(PHONE);
phone.addEventListener('change', () => location.reload());

if (phone.matches) playClips(); else import('./main');
