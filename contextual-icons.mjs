export const toolbarGlyphs=Object.freeze({
 shape:'M3 5h11v11H3z M14 9l7 6-6 6-5-5',
 'pick-node-icon':'M4 4h16v16H4z M12 7l1.4 3 3.3.4-2.4 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.4-2.3 3.3-.4z',
 'fill-color':'M4 10l6-6 7 7-6 6a2 2 0 0 1-2.8 0l-4.2-4.2a2 2 0 0 1 0-2.8z M7 3l4 4 M5 12h11 M20 12c-1 1.5-2 2.7-2 4a2 2 0 0 0 4 0c0-1.3-1-2.5-2-4z',
 'text-color':'M5 16l5-12 5 12 M7 12h6 M19 9v7 M16 9h6',
 'fit-label':'M3 6V3h3 M18 3h3v3 M21 18v3h-3 M6 21H3v-3 M7 8h10 M7 12h7 M7 16h10',
 'fit-zone':'M4 6V3h3 M17 3h3v3 M20 17v4h-3 M7 21H4v-4 M8 8h8v8H8z',
 padding:'M4 4h16v16H4z M9 9h6v6H9z',
 style:'M3 6h7m4 0h7 M3 12h18 M3 18h18',
 arrows:'M4 12h15 M14 7l5 5-5 5',
 'route-tools':'M3 17h6V7h12 M17 3l4 4-4 4',
 'remove-waypoint':'M4 12h16 M8 8h8v8H8z',
 align:'M4 3v18 M7 6h11v4H7z M7 14h7v4H7z',
 distribute:'M4 4v16 M20 4v16 M8 8h3v8H8z M13 8h3v8h-3z',
 'match-size':'M3 4h10v10H3z M11 10h10v10H11z',
 more:'M4 12h1 M11.5 12h1 M19 12h1'
});

export function toolbarCapacity(count,space,width,gap){
  if(count===0||space>=count*width+(count-1)*gap)return count;
  return Math.min(count-1,Math.max(0,Math.floor((space+gap)/(width+gap))-1));
}
