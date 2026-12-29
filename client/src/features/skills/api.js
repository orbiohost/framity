// Skills: how somebody wants their videos edited, written once (server/api/src/routes/skills.js).
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

const send = (path, method, body) => api(`/api/skills${path}`, { method, body });
export const skillsApi = {
  /** { mine, most, library } */
  list: () => api('/api/skills'),
  read: (id) => api(`/api/skills/library/${encodeURIComponent(id)}`).then((d) => d.skill),
  create: (body) => send('', 'POST', body).then((d) => d.skill),
  update: (id, body) => send(`/${id}`, 'PATCH', body).then((d) => d.skill),
  remove: (id) => api(`/api/skills/${id}`, { method: 'DELETE' }),
  /** A draft to look over, from { text } or { projectId }. Nothing is saved. */
  shape: (body) => send('/shape', 'POST', body).then((d) => d.skill),
  pick: (body) => send('/pick', 'POST', body).then((d) => d.skills),
};

export const NO_SKILLS = { use: [], off: [] };

/** The skills that would go along with this text, a moment after the last key: [{ id, name, why }]. */
export function usePicked({ text, place, campaignId, projectId, skills, on = true }) {
  const [picked, setPicked] = useState([]);
  const said = text.trim(), use = skills.use.join(), off = skills.off.join(), idle = !on || (said.length < 4 && !use && !campaignId && !projectId);
  useEffect(() => {
    if (idle) { setPicked([]); return undefined; }
    let live = true;
    const timer = setTimeout(() => skillsApi.pick({ text: said, place, campaignId, projectId, use: use.split(',').filter(Boolean), off: off.split(',').filter(Boolean) })
      .then((list) => live && setPicked(list)).catch(() => {}), 450); // (only shown: the server chooses again when it starts)
    return () => { live = false; clearTimeout(timer); };
  }, [idle, said, place, campaignId, projectId, use, off]);
  return picked;
}
/** Without one that was going along. */
export const without = (skills, id) => ({ use: skills.use.filter((x) => x !== id), off: [...new Set([...skills.off, id])].slice(-10) });
export const withSkill = (skills, id) => ({ use: [...new Set([...skills.use, id])].slice(-3), off: skills.off.filter((x) => x !== id) });
