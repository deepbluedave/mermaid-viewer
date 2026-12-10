// Shared, curated catalogue. No inference, service calls or access to the open document.
export const designPurposes=['process','risk','compare'];
const examples=[
 {id:'stormwatch',purpose:'process',title:'Stormwatch',summary:'Follow a hilltop reading to a verified flood alert.',
  whyItWorks:'Use zones for stages. Separate the primary path from retries with line style and colour. Give parallel lines room to read.',
  features:['Nested zones','Icon nodes','Manual routes and labels','Trace','Searchable attributes'],
  tryNext:'Trace Hilltop mast → Riverside team. Find Owner: Duty engineer. Collapse Operator detail to simplify the view.'},
 {id:'field-notes',purpose:'risk',title:'The Field Notes Boundary',summary:'Show where private information stops and approved material begins.',
  whyItWorks:'Make the boundary visible. Give the hold branch a different colour and line style. Put handling details in notes and attributes rather than making the labels longer.',
  features:['Trust-boundary zones','Decision node','Conditional routes','Searchable attributes','Editable PowerPoint'],
  tryNext:'Find Handling: Restricted. Trace the Research notebook to Public summary. Export the briefing as one editable PowerPoint slide.'},
 {id:'reading-room',purpose:'compare',title:'The Reading Room',summary:'Compare three ways of opening a community archive to visitors.',
  whyItWorks:'Use the same row structure for each option. Keep the trade-off visible on every card and put the recommendation underneath, rather than using arrows to imply a ranking.',
  features:['Aligned zones','Markdown emphasis','Custom colours','Shared Properties','Format Painter'],
  tryNext:'Shift-select two cards and change their shared fill in Properties. Use Format Painter to reuse a card style without copying its text.'}
];
const pathFor=(id,extension)=>`diagrams/examples/${id}.${extension}`;
export function exploreDesigns(purpose){
  if(purpose!==undefined&&!designPurposes.includes(purpose))throw new Error('Choose process, risk or compare, or omit purpose to see every design.');
  return examples.filter(e=>!purpose||e.purpose===purpose).map(e=>({
    ...structuredClone(e),
    previewUrl:new URL(pathFor(e.id,'svg'),import.meta.url).href,
    projectUrl:new URL(pathFor(e.id,'mermaid-project.json'),import.meta.url).href,
    githubProjectUrl:'https://github.com/deepbluedave/mermaid-viewer/blob/main/'+pathFor(e.id,'mermaid-project.json')
  }));
}
