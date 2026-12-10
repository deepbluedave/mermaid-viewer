// Shared, curated catalogue. No inference, service calls or access to the open document.
export const designPurposes=['process','risk','compare'];
export const designCategories=[
 {id:'design-patterns',title:'Design patterns',description:'Reusable layouts for explaining processes, risks and trade-offs.'},
 {id:'aws-architecture',title:'AWS architectures',description:'Editable, source-linked adaptations of AWS Well-Architected references.'},
 {id:'kanban-workflows',title:'Kanban workflows',description:'Static board designs for human, agent and deterministic automation handoffs.'}
];
const examples=[
 {id:'stormwatch',category:'design-patterns',purpose:'process',title:'Stormwatch',summary:'Follow a hilltop reading to a verified flood alert.',
  whyItWorks:'Use zones for stages. Separate the primary path from retries with line style and colour. Give parallel lines room to read.',
  features:['Nested zones','Icon nodes','Manual routes and labels','Trace','Searchable attributes'],
  tryNext:'Trace Hilltop mast → Riverside team. Find Owner: Duty engineer. Collapse Operator detail to simplify the view.'},
 {id:'field-notes',category:'design-patterns',purpose:'risk',title:'The Field Notes Boundary',summary:'Show where private information stops and approved material begins.',
  whyItWorks:'Make the boundary visible. Give the hold branch a different colour and line style. Put handling details in notes and attributes rather than making the labels longer.',
  features:['Trust-boundary zones','Decision node','Conditional routes','Searchable attributes','Editable PowerPoint'],
  tryNext:'Find Handling: Restricted. Trace the Research notebook to Public summary. Export the briefing as one editable PowerPoint slide.'},
 {id:'reading-room',category:'design-patterns',purpose:'compare',title:'The Reading Room',summary:'Compare three ways of opening a community archive to visitors.',
  whyItWorks:'Use the same row structure for each option. Keep the trade-off visible on every card and put the recommendation underneath, rather than using arrows to imply a ranking.',
  features:['Aligned zones','Markdown emphasis','Custom colours','Shared Properties','Format Painter'],
  tryNext:'Shift-select two cards and change their shared fill in Properties. Use Format Painter to reuse a card style without copying its text.'},
 {id:'aws-multi-az',category:'aws-architecture',purpose:'risk',title:'AWS: Three-AZ web workload',summary:'Walk through a regional web workload spread across three Availability Zones.',
  whyItWorks:'The drawing separates AZ-scoped compute from regional services. Use it to walk through what happens to traffic and storage when one zone is unavailable.',
  features:['Availability Zone boundaries','AWS service icons','Traffic and failure paths','Source notes','Trace'],
  tryNext:'Trace Users → Primary, then find Fault domain: AZ B. Inspect the availability and connection-recovery assumptions in Notes.',
  sources:[{title:'AWS Reliability Pillar: REL10-BP01, Figure 9',url:'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_fault_isolation_multiaz_region_system.html'}]},
 {id:'aws-serverless',category:'aws-architecture',purpose:'process',title:'AWS: Serverless web application',summary:'Follow sign-in, static delivery and authenticated requests through AWS managed services.',
  whyItWorks:'Give authentication, static delivery and API calls distinct paths. Service icons identify the real components, while separate notes mark review considerations.',
  features:['AWS service icons','CloudFront origin paths','Authentication','Regional boundary','Source notes'],
  tryNext:'Compare Trace Browser → DynamoDB with Browser → S3. Inspect Gateway notes for the token validation boundary.',
  sources:[{title:'AWS Serverless Applications Lens: web application, Figure 6',url:'https://docs.aws.amazon.com/wellarchitected/latest/serverless-applications-lens/web-application.html'}]},
 {id:'kanban-audit-evidence',category:'kanban-workflows',purpose:'process',title:'Audit evidence intake',summary:'Design the path from evidence request to reviewed, recorded evidence.',
  whyItWorks:'Each column states its entry, work and exit. An agent can prepare an assessment; a person accepts or returns it, and a deterministic step records the result.',
  features:['Role icons','Static Kanban columns','Review and return routes','Entry and exit criteria','Searchable attributes'],
  tryNext:'Find Owner: Control reviewer. Follow the signed-decision handoff and inspect the dashed rework branch.'},
 {id:'kanban-invoice-exceptions',category:'kanban-workflows',purpose:'process',title:'Invoice exception workflow',summary:'Design the handoffs for invoices a deterministic match cannot clear.',
  whyItWorks:'Matching rules, agent investigation and human decisions have different owners. Release and evidence recording follow an explicit gate.',
  features:['Role icons','Static Kanban columns','Exception route','Human approval gate','Entry and exit criteria'],
  tryNext:'Find Owner: Finance approver. Inspect how the signed decision binds to a version and what happens if it goes stale.'}
];
const pathFor=(id,extension)=>`diagrams/examples/${id}.${extension}`;
export function exploreDesigns(purpose,category){
  if(purpose!==undefined&&!designPurposes.includes(purpose))throw new Error('Choose process, risk or compare, or omit purpose to see every design.');
  if(category!==undefined&&!designCategories.some(c=>c.id===category))throw new Error('Choose design-patterns, aws-architecture or kanban-workflows, or omit category.');
  return examples.filter(e=>(!purpose||e.purpose===purpose)&&(!category||e.category===category)).map(e=>({
    ...structuredClone(e),
    previewUrl:new URL(pathFor(e.id,'svg'),import.meta.url).href,
    projectUrl:new URL(pathFor(e.id,'mermaid-project.json'),import.meta.url).href,
    githubProjectUrl:'https://github.com/deepbluedave/mermaid-viewer/blob/main/'+pathFor(e.id,'mermaid-project.json')
  }));
}
