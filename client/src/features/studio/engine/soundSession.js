/*
 * iPhone / iPad: the ring switch on silent mutes Web Audio (the timeline) but not a <video> (the media
 * preview), so a clip had sound in one and none in the other. While the timeline plays, the page says
 * it is playing media, which the switch leaves alone. That mode can't record, so it is left out while a
 * microphone is open.
 */
const mics = new Set();
const micLive = () => {
  for (const s of mics) if (!s.getAudioTracks().some((t) => t.readyState === 'live')) mics.delete(s);
  return mics.size > 0;
};

function setSession(type) {
  const session = typeof navigator === 'undefined' ? null : navigator.audioSession;
  if (!session || session.type === type) return;
  try {
    session.type = type;
  } catch {} // (a browser that doesn't know this type)
}

export const timelineSound = (on) => setSession(on && !micLive() ? 'playback' : 'auto');

/** getUserMedia for a microphone. */
export async function openMic(audio) {
  setSession('auto');
  const stream = await navigator.mediaDevices.getUserMedia({ audio });
  mics.add(stream);
  return stream;
}
