// Rebuild the two fictional Kanban workflow templates. SVGs are exported by Diagram Studio.
import {writeFileSync} from 'node:fs';
import {emptyModel,validateModel,nodeMetrics} from '../core.mjs';
const attrs=values=>Object.entries(values).map(([name,value])=>({name,value:String(value)}));
const paint={
  Human:{fill:'#fff6e8',line:'#a15c29',ink:'#703a16',icon:'studio:human'},
  Agent:{fill:'#efeafb',line:'#7952a5',ink:'#543681',icon:'studio:agent'},
  Script:{fill:'#e7f4f4',line:'#267484',ink:'#134857',icon:'studio:server'},
};
const boardInk='#152e46', descriptionInk='#223f57';
const left=32, top=164, step=424, lane=370, span=step*4+lane;
const node=(m,id,label,x,y,width,height,opts={})=>{
 const n={id,label,x,y,width,height,manualSize:{width,height},parentId:null,shape:'rounded',textFormat:'markdown',backgroundColor:'#ffffff',fontColor:descriptionInk,borderColor:'#a5b5c4',borderWidth:1.5,...opts};
 const metrics=nodeMetrics(n,m.settings.fontSize);
 if(metrics.width>width||metrics.height>height)throw new Error(`${id}: text/icon needs ${metrics.width}×${metrics.height} but received ${width}×${height}`);
 m.nodes.push(n);
};
const zone=(m,id,label,x,y,width,height,fill,line)=>m.zones.push({id,label,x,y,width,height,parentId:null,backgroundColor:fill,borderColor:line,borderWidth:2,borderStyle:'solid'});
const edge=(m,id,source,target,colour,opts={})=>m.edges.push({
 id,source,target,label:'',color:colour,labelBackgroundColor:'#ffffff',style:'normal',direction:'forward',routing:'orthogonal',sourceSide:'east',targetSide:'west',borderWidth:2.6,...opts,
});
const boards=[
 {
  slug:'kanban-audit-evidence',
  title:'Audit evidence intake',
  subtitle:'WORKFLOW DESIGN  /  CONTROLS ASSURANCE  /  NO ACTIVE WORK ITEMS',
  banner:'From a test request to an approved evidence index',
  premise:'A model can suggest mappings and flag gaps. The accountable control reviewer alone decides whether evidence is adequate.',
  columns:[
   {title:'Scope the request',role:'Human',owner:'Audit coordinator',work:'Define the control, period\nand permitted source.',input:'Control + test objective\nExpected date range',output:'Approved request brief\nwith source boundaries',rule:'Name a control owner and\na separate reviewer.',note:'Choose the population, expected collection method, allowed source system and reporting period. The requester cannot unilaterally change the approved scope once collection starts.'},
   {title:'Collect artefacts',role:'Script',owner:'Collection job',work:'Fetch allowed records,\nhash and register each.',input:'Approved request brief\nRead-only connector scope',output:'Evidence manifest with\nsource links and hashes',rule:'Log provenance. Never\nchange a source record.',note:'Use an allowlisted connector and minimum data needed. Capture collector identity, capture time, period, hash, version and source URI. Raw evidence stays in the authorised store.'},
   {title:'Triage evidence',role:'Agent',owner:'Evidence assistant',work:'Suggest control mappings\nand flag coverage gaps.',input:'Evidence manifest\nControl test procedure',output:'Draft mappings, source\nlinks and gap flags',rule:'No pass or fail decision.\nNo invented evidence.',note:'Every recommendation points to manifest entries. The assistant can highlight contradictions and uncertainty; it cannot expand scope, request broader access, change evidence or decide adequacy.'},
   {title:'Assess and sign off',role:'Human',owner:'Control reviewer',work:'Check coverage and source,\nthen approve or return.',input:'Draft mappings + gaps\nEvidence manifest',output:'Signed decision or\nspecific rework request',rule:'Reviewer sign-off is\na hard gate.',note:'Check that evidence is relevant, covers the right period and reflects the test population. The reviewer records who decided, when, the rationale, and unresolved gaps. Return ambiguous collection or mappings rather than overriding silently.'},
   {title:'File the decision',role:'Script',owner:'Records job',work:'Verify the sign-off and\nfile an immutable index.',input:'Signed approval\nManifest + policy IDs',output:'Indexed evidence pack\nAudit trail + receipt',rule:'No signed decision,\nno filing as approved.',note:'Check that the signature references the same manifest version. Write an idempotent index and keep evidence references access-controlled. Apply the configured retention schedule and send the authorised completion receipt.'},
  ],
  exceptions:[
   {anchor:1,position:0,title:'Scope or access mismatch',body:'Stop collection and return to the audit coordinator.\nDo not broaden connector access.',note:'Trigger: inaccessible, unexpected or out-of-period source. Owner: audit coordinator. Re-entry: approve a revised scoped request or record inability to collect.'},
   {anchor:3,position:2,title:'Evidence gap or disagreement',body:'Reviewer returns to the evidence assistant, or\nrequests scoped recollection. Keep the original.',note:'Trigger: insufficient coverage, provenance or incorrect mapping. Re-entry: use the previous version as a baseline; create a new manifest version only if recollecting.'},
  ],
  record:'Manifest version + file hashes  /  decision actor, time and rationale  /  retention class',
  kpi:'First-pass acceptance  /  median time to sign-off  /  count of unverified sources',
 },
 {
  slug:'kanban-invoice-exceptions',
  title:'Invoice exception workflow',
  subtitle:'WORKFLOW DESIGN  /  ACCOUNTS PAYABLE  /  NO ACTIVE WORK ITEMS',
  banner:'From a failed match to a controlled accounting release',
  premise:'Separate facts, assistance and authority. A model may summarise an exception but cannot change payee details or release payment.',
  columns:[
   {title:'Match and validate',role:'Script',owner:'Matching service',work:'Check invoice against\norder and receipt.',input:'Invoice + purchase order\nGoods receipt record',output:'Rule-coded mismatch\nwith source evidence',rule:'Clean matches follow\nstandard AP policy.',note:'Run exact duplicate checks, PO/receipt match and currency/tolerance rules. Preserve the original document and write rule versions and evidence IDs. This board begins at the exception path.'},
   {title:'Explain the exception',role:'Agent',owner:'AP assistant',work:'Assemble an evidence pack\nand suggest next action.',input:'Rule-coded mismatch\nApproved records',output:'Sourced recommendation\nor explicit uncertainty',rule:'Read-only. No payee edits\nor supplier messages.',note:'Summarise conflicting evidence and cite the exact invoice, PO and receipt lines. An agent can suggest the next check but cannot initiate payment or update supplier details.'},
   {title:'Resolve missing facts',role:'Human',owner:'AP specialist',work:'Verify discrepancies and\ncollect approved evidence.',input:'Recommendation + sources\nOpen discrepancy list',output:'Verified correction,\nreject or hold decision',rule:'Verify account changes\nvia approved channels.',note:'Resolve quantity, tax, duplicate or budget discrepancies with the appropriate owner. Bank detail exceptions go to a separate verified master-data process. Re-run checks after any authorised correction.'},
   {title:'Approve the release',role:'Human',owner:'Finance approver',work:'Accept the exception or\nreturn it for rework.',input:'Corrected evidence\nRule re-check result',output:'Approval tied to the\nexact invoice version',rule:'Approver must be\nseparate from resolver.',note:'Check delegated authority and separation of duties. Record the approved amount, version and decision. Changes to the invoice invalidate approval. A rejection closes the exception without posting.'},
   {title:'Post authorised entry',role:'Script',owner:'Ledger job',work:'Re-check policy and post\nonce to the AP ledger.',input:'Version-bound approval\nValidated coding',output:'Posting ID, receipt\nand audit trail',rule:'Not a payment instruction.\nFail closed on changes.',note:'Use a version-bound idempotency key, confirm the approval is still valid and accept only authorised ledger coding. Treasury payment is outside this template. Do not automatically re-post after an uncertain result.'},
  ],
  exceptions:[
   {anchor:1,position:0,title:'Unclear or conflicting evidence',body:'AP specialist checks source records. Never turn\nan uncertain recommendation into a posting.',note:'Trigger: missing receipt, conflicting source record or suspected duplicate. Re-entry: matching service re-runs the relevant checks after evidence is corrected.'},
   {anchor:3,position:2,title:'Approval denied or stale',body:'Return to resolution, or hold. If the invoice\nchanges, repeat the check and obtain approval.',note:'Trigger: unauthorised approver, material invoice change, failed coding or policy check. Re-entry: verified correction and fresh approval; suspected fraud follows a separate escalation.'},
  ],
  record:'Invoice version + rule codes  /  resolver and approver IDs  /  hold or posting receipt',
  kpi:'Age of open exceptions  /  repeat mismatch rate  /  time from correction to approval',
 },
];
function build(b){
 const m=emptyModel();Object.assign(m.settings,{theme:'paper',fontSize:16,direction:'LR',view:{x:24,y:24,scale:.64}});
 node(m,'Title',`**${b.title.toUpperCase()}**\n${b.banner}\n${b.subtitle}`,left,25,span,106,{backgroundColor:boardInk,fontColor:'#ffffff',borderColor:boardInk,notes:`${b.premise} Fictional workflow template. These cards define a process and are not active tickets or operational instructions.`,attributes:attrs({Type:'Static Kanban design',Scope:'Fictional',Read:'Left to right'})});
 for(let i=0;i<b.columns.length;i++){
  const c=b.columns[i], p=paint[c.role], x=left+i*step, id='Stage'+(i+1);
  zone(m,id,`${String(i+1).padStart(2,'0')}   /   ${c.title}`,x,top,lane,677,p.fill,p.line);
  // The editor renders iconPosition=bottom before its text in the screen coordinate display.
  node(m,id+'Owner',`**${c.role==='Script'?'SYSTEM / SCRIPT':c.role.toUpperCase()}**\n${c.owner}`,x+18,top+47,lane-36,120,{parentId:id,shape:'icon',icon:p.icon,iconPosition:'bottom',iconForm:'rounded',iconSize:50,fontColor:p.ink,borderColor:p.line,notes:c.note,attributes:attrs({Role:c.role==='Script'?'Deterministic script':c.role,Owner:c.owner,Stage:i+1})});
  const cards=[
   ['Work','Column purpose',c.work,191],
   ['Input','Entry / input',c.input,312],
   ['Outcome','Exit / outcome',c.output,433],
   ['Policy','Control / gate',c.rule,554],
  ];
  for(const [suffix,title,body,y] of cards)node(m,id+suffix,`**${title}**\n${body}`,x+18,top+y,lane-36,97,{parentId:id,borderColor:p.line,notes:c.note,attributes:attrs({Stage:i+1,Role:c.role,Card:title,Owner:c.owner})});
  if(i>0)edge(m,'Next'+i,'Stage'+i+'Owner',id+'Owner','#405c72');
 }
 zone(m,'Exceptions','EXCEPTION DESIGN  /  REWORK OR HOLD',left,top+742,span,166,'#fff3ed','#b66d54');
 for(const e of b.exceptions){
  const id='Exception'+e.anchor;
  node(m,id,`**${e.title}**\n${e.body}`,left+24+e.position*step,top+794,step*2-35,97,{parentId:'Exceptions',borderColor:'#b66d54',notes:e.note,attributes:attrs({Card:'Exception',Disposition:'Return or hold'})});
  edge(m,'Return'+e.anchor,'Stage'+(e.anchor+1)+'Policy',id,'#b64f38',{sourceSide:'south',targetSide:'north',style:'dashed',borderWidth:2.5});
 }
 node(m,'Ops',`**Operational record and measures**\nRecord: ${b.record}\nTrack: ${b.kpi}`,left,top+934,span,111,{backgroundColor:boardInk,fontColor:'#ffffff',borderColor:boardInk,notes:b.premise,attributes:attrs({Card:'Operational measures'})});
 return validateModel(m);
}
for(const b of boards){
 const out=new URL('../diagrams/examples/'+b.slug+'.mermaid-project.json',import.meta.url);
 writeFileSync(out,JSON.stringify(build(b),null,2)+'\n');
}
