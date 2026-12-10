// Shared text matching for desktop insert and command discovery. Exact labels
// win over synonyms; every query word must match somewhere in the entry.
export const normalizeDiscovery = value => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function rankDiscovery(entries, query) {
  const needle = normalizeDiscovery(query);
  if (!needle) return [...entries];
  const tokens = needle.split(' ');
  return entries.map((entry,index) => {
    const label = normalizeDiscovery(entry.label), text = normalizeDiscovery([entry.label,entry.keywords,entry.group].join(' '));
    if (!tokens.every(part => text.includes(part))) return null;
    const score = label === needle ? 0 : label.startsWith(needle) ? 1 : label.includes(needle) ? 2 :
      tokens.every(part => label.split(' ').some(word => word.startsWith(part))) ? 3 : 4;
    return {entry,index,score};
  }).filter(Boolean).sort((a,b)=>a.score-b.score||a.index-b.index).map(x=>x.entry);
}
