// The numbers the home page shows, counted from the app's own lists so they never get old.
// Only for server pages: the lists are large and the browser doesn't need them.
import { TEMPLATES } from '@framity/shared';
import { ALL_TRANSITIONS } from '@framity/shared/studio/catalog';
import { EFFECT_LOOKS } from '@framity/shared/studio/effectLooks';
import { LAYER_EFFECTS, MOTION_GRAPHICS } from '@framity/shared/studio/layerCatalog';
import { ALL_MOVES } from '@framity/shared/studio/moves';
import { ALL_SOUNDS } from '@framity/shared/studio/soundEffects';
import { VOICES, VOICE_EMOTIONS, VOICE_STYLES } from '@framity/shared/studio/voices';

const down = (n) => `${(Math.floor(n / 10) * 10).toLocaleString('en-US')}+`; // 1033 -> "1,030+"

export const NUMBERS = {
  templates: TEMPLATES.length,
  transitions: down(ALL_TRANSITIONS.length),
  effects: down(LAYER_EFFECTS.length + EFFECT_LOOKS.length),
  moves: down(Object.values(ALL_MOVES).reduce((sum, list) => sum + list.length, 0)),
  motion: MOTION_GRAPHICS.length,
  voices: VOICES.length,
  voiceEmotions: VOICE_EMOTIONS.length,
  voiceStyles: VOICE_STYLES.length,
  sounds: down(ALL_SOUNDS.length),
};

// Voices with a play button: [id, name, how it sounds]
export const VOICE_SAMPLES = ['asha', 'vikram', 'zara', 'mohan', 'emma', 'henry'].map((id) => VOICES.find((v) => v[0] === id)).filter(Boolean).map((v) => v.slice(0, 3));
