// Rebuild the editable AWS examples using the repository's model validator.
// Usage: node tools/gallery-aws.mjs [path/to/repository/core.mjs] [output-directory]
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [corePath,outDir='diagrams/examples']=process.argv.slice(2);
const {emptyModel,validateModel}=await import(corePath?pathToFileURL(resolve(corePath)):new URL('../core.mjs',import.meta.url));
mkdirSync(outDir,{recursive:true});
const REL='https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_fault_isolation_multiaz_region_system.html';
const WEB='https://docs.aws.amazon.com/wellarchitected/latest/serverless-applications-lens/web-application.html';
const RDS='https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html';
const NAT='https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html';
const CF='https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html';
const COG='https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-integrate-with-cognito.html';
const ink='#143048', blue='#23698d', indigo='#6c52a0', amber='#976018',teal='#257866',grey='#5d768a',white='#ffffff';
const tags=o=>Object.entries(o).map(([name,value])=>({name,value}));
function model(){const m=emptyModel();Object.assign(m.settings,{theme:'clean',fontSize:18,direction:'LR',view:{x:25,y:25,scale:.54}});return m;}
function save(slug,m){writeFileSync(resolve(outDir,slug+'.mermaid-project.json'),JSON.stringify(validateModel(m),null,2)+'\n');}
function node(m,id,label,x,y,width,height,opts={}){
 m.nodes.push({id,label,x,y,width,height,shape:'rounded',manualSize:{width,height},parentId:null,textFormat:'markdown',backgroundColor:white,borderColor:'#9db4c4',fontColor:ink,borderWidth:1.5,...opts});
}
function icon(m,id,label,x,y,w,h,reference,parentId,description,notes='',attribute={}){
 node(m,id,label,x,y,w,h,{shape:'icon',icon:reference,iconForm:'none',iconPosition:'bottom',iconSize:48,parentId,description,notes,attributes:tags(attribute)});
}
function zone(m,id,label,x,y,width,height,colour,border,parentId=null,notes=''){
 m.zones.push({id,label,x,y,width,height,parentId,backgroundColor:colour,borderColor:border,borderStyle:'solid',borderWidth:1.5,notes});
}
function edge(m,id,source,target,label,colour,sourceSide='east',targetSide='west',other={}){
 m.edges.push({id,source,target,label,color:colour,labelBackgroundColor:white,style:'normal',direction:'forward',routing:'orthogonal',sourceSide,targetSide,borderWidth:2.4,...other});
}
function title(m,label,subtitle,width,notes){
 node(m,'Title',`**${label}**\n${subtitle}`,26,22,width,86,{backgroundColor:ink,borderColor:ink,fontColor:white,notes});
}
function review(m,id,label,x,y,w,notes,theme=grey){
 node(m,id,label,x,y,w,82,{parentId:'Review',borderColor:theme,notes,attributes:tags({Kind:'Review overlay'})});
}
function heading(m,id,label,x,y,w,h,parentId,notes=''){
 node(m,id,label,x,y,w,h,{parentId,backgroundColor:'#edf3f8',borderColor:'#879eaf',notes});
}

{
 const m=model();
 title(m,'AWS · THREE-AZ WEB WORKLOAD','Reliability Pillar · REL10-BP01 · Figure 9, redrawn for architecture review',1780,
 `Source: ${REL} (Figure 9 and implementation guidance). This independently drawn diagram retains the source services and fault boundaries. Egress, health-routing and failover labels explain documented operation; the separate review strip is illustrative. No second Region, VPC endpoints, recovery time, or capacity figures are assumed.`);
 icon(m,'Users','**Users**',598,123,218,92,'studio:human',null,'Public users send HTTPS requests to the load balancer.');
 m.nodes.at(-1).iconPosition='top';
 zone(m,'Region','AWS REGION  /  SINGLE REGION',26,230,1780,732,'#edf3fa',blue,null,'AZs are separated fault domains within a Region, not separate Regions. Regional disaster recovery is out of scope.');
 zone(m,'VPC','AMAZON VPC  /  THREE AVAILABILITY ZONES',45,282,1330,647,'#f6f9fc',blue,'Region');
 zone(m,'Regional','REGIONAL SERVICES  /  OUTSIDE VPC',1400,282,382,647,'#edf7f3',teal,'Region','AWS draws S3 and DynamoDB outside the VPC: they are managed Regional services. Endpoint and egress choices are not implied by this illustration.');
 icon(m,'ELB','**Elastic Load Balancing**\nAll three AZs',565,347,284,113,'logos:aws-elb','VPC',
 'The load balancer spans the three AZs and makes health-based routing decisions.',`The source says ELB. AWS implementation guidance recommends ALB or NLB; this web illustration shows HTTPS and assumes cross-zone load balancing where relevant. Do not infer identical ALB and NLB failure behaviour. ${REL}`,{Tier:'Ingress',Scope:'Three AZs'});
 m.nodes.at(-1).iconPosition='top';
 heading(m,'Compute','**EC2 Auto Scaling group**\nOne group across all three AZs',986,338,335,82,'VPC',
 'Obtain enough healthy capacity from the surviving zones even before scale-out completes. The group is not a separate network hop.');
 for(const [k,x] of [['A',74],['B',510],['C',946]]){
   const az='AZ'+k;
   zone(m,az,'AVAILABILITY ZONE '+k, x,542,392,343, k==='A'?'#f3f4fc':k==='B'?'#f2f7fb':'#eef7f6',indigo,'VPC',
    'Separate zonal fault domain. The egress path shown is local to this zone.');
   icon(m,'EC2'+k,'**Amazon EC2**\nApp targets',x+171,617,193,115,'logos:aws-ec2',az,'Application compute in the shared Auto Scaling group.',
    `Figure 9 distributes instances across the three AZs. Test surviving capacity and verify the customer path under an AZ loss. ${REL}`,{Tier:'Compute','Fault domain':'AZ '+k});
   icon(m,'NAT'+k,'**NAT**\nZonal egress',x+15,617,147,115,'logos:aws-vpc',az,'Outbound IPv4 egress for workloads in this AZ.',
    `Figure 9 shows a NAT gateway per AZ. This example uses the zonal model in that figure, not a Regional NAT gateway. Route each private subnet's default IPv4 egress to its local public NAT, if public egress is needed. The matching AWS NAT-specific mark is not bundled, so this uses the bundled VPC-family mark. ${NAT}`,{Tier:'Egress','Fault domain':'AZ '+k});
   edge(m,'Route'+k,'ELB','EC2'+k,'',blue,k==='A'?'west':k==='B'?'south':'east','north',{borderWidth:3,...(k==='A'?{waypoints:[{x:544,y:448},{x:339,y:531}]}:k==='B'?{waypoints:[{x:707,y:494},{x:777,y:554}]}:{}),notes:'With the chosen ELB behaviour, send traffic to healthy app targets across enabled zones.'});
   edge(m,'Egress'+k,'EC2'+k,'NAT'+k,'',grey,'west','east',{style:'dashed',notes:'Optional outbound path. Not the inbound user path.'});
 }
 icon(m,'Primary','**Amazon RDS**\nPrimary',244,751,190,110,'logos:aws-rds','AZA','The primary serves database traffic in normal operation.',
  `Traditional Multi-AZ DB instance deployment as depicted in Figure 9. The application uses the DB endpoint rather than binding to a host IP. ${RDS}`,{Tier:'Data','Fault domain':'AZ A','Database role':'Primary'});
 icon(m,'Standby','**Amazon RDS**\nStandby',683,751,190,110,'logos:aws-rds','AZB','The standby can be promoted; it is not an application read target.',
  `This is a Multi-AZ DB instance with one standby, not a Multi-AZ DB cluster with readable standbys. RDS handles automatic failover when applicable. A client must reconnect after failover; do not claim uninterrupted connections. ${RDS}`,
  {Tier:'Data','Fault domain':'AZ B','Database role':'Standby'});
 icon(m,'S3','**Amazon S3**\nS3 Standard storage',1520,438,230,133,'logos:aws-s3','Regional','Regional S3 Standard storage outside the VPC boundary.',
  'The figure shows protection across AZs. This redraw specifies S3 Standard, not a One Zone class.',{Tier:'Data',Scope:'Regional'});
 icon(m,'DynamoDB','**Amazon DynamoDB**\nKey-value data',1520,670,230,133,'logos:aws-dynamodb','Regional','Regional managed table, replicated across AZs.',
  'This figure shows in-Region resilience only, not a global table or multi-Region writes.',{Tier:'Data',Scope:'Regional'});
 heading(m,'AZCNote','**Compute only in the reference**\nNo RDS standby in this AZ',968,765,342,78,'AZC','The source places the RDS standby in AZ B only.');
 edge(m,'Inbound','Users','ELB','HTTPS',blue,'south','west',{borderWidth:3.2,waypoints:[{x:707,y:250},{x:497,y:250},{x:497,y:420}]});
 edge(m,'SQL','EC2A','Primary','',teal,'east','north',{waypoints:[{x:450,y:741},{x:339,y:741}],notes:'Representative arrow; eligible app targets in B and C use the same RDS DB endpoint.'});
 edge(m,'ReplicaSync','Primary','Standby','Synchronous standby',indigo,'east','west',{style:'dashed'});
 edge(m,'Objects','EC2C','S3','Object API',teal,'east','west',{waypoints:[{x:1470,y:644},{x:1470,y:470}],notes:'Illustrative logical data access; does not assert which network path or API endpoint implementation is configured.'});
 edge(m,'Records','EC2C','DynamoDB','Table API',teal,'east','west',{waypoints:[{x:1507,y:660},{x:1507,y:702}],notes:'Illustrative logical data access; the other app targets can use the same Regional service.'});
 zone(m,'Review','DESIGN REVIEW  /  ILLUSTRATIVE CHECKS, NOT ADDITIONAL INFRASTRUCTURE',26,993,1780,172,'#fff5e8',amber);
 review(m,'HealthyCapacity','**01 · Surviving capacity**\nCan two AZs meet demand?',50,1053,407,'Under an AZ impairment, verify traffic on healthy targets and the effective capacity and quotas before relying on scale-out.',amber);
 review(m,'Reconnect','**02 · Database failover**\nMeasure reconnect and retries',480,1053,420,'Observe endpoint changes, pooled connections and bounded retries in an approved resilience exercise.',amber);
 review(m,'LocalEgress','**03 · Zonal egress**\nNo cross-AZ NAT dependency',924,1053,420,'Review route tables and the selected NAT deployment model.',amber);
 review(m,'RegionLoss','**04 · Regional limit**\nNot a Region-loss design',1370,1053,410,'Multi-AZ does not cover an entire Region’s loss. Decide whether business recovery objectives justify a separate multi-Region strategy.',amber);
 save('aws-multi-az',m);
}

{
 const m=model();
 title(m,'AWS · SERVERLESS WEB APPLICATION','Serverless Applications Lens · Figure 6 · User identity, static assets and CRUD request paths',1540,
 `Source: ${WEB}. This is a fresh drawing of Figure 6, not a deployed AWS workload. Layers, control labels and separate implementation checks clarify the design. Figure 6 does not imply provisioned concurrency, API caching, cross-Region failover or a VPC.`);
 zone(m,'Cloud','AWS CLOUD  /  GLOBAL EDGE AND REGIONAL MANAGED SERVICES',300,143,1266,633,'#f4f6fa',blue);
 zone(m,'Identity','IDENTITY  /  USER POOL',317,208,391,212,'#fcf0f5',indigo,'Cloud','The browser signs in to the user pool; protected API requests use the returned token.');
 zone(m,'Static','STATIC ORIGIN  /  SITE FILES',918,208,620,212,'#eff7f2',teal,'Cloud','CloudFront reaches the S3 origin for static objects, separate from REST API requests.');
 zone(m,'Api','REGIONAL BACKEND  /  AUTHENTICATED API AND DATA',640,475,898,274,'#eff6fa',blue,'Cloud','A logical managed service grouping, not a VPC/subnet boundary. API Gateway authorizes requests before Lambda executes.');
 icon(m,'Client','**Browser**\nWeb application',36,450,170,131,'studio:human',null,'Website user opens the front end and signs in.',`The browser makes separate CloudFront and Cognito requests; the authenticated API requests subsequently carry the token. ${WEB}`,{Scope:'Client',Path:'Sign-in and web'});
 icon(m,'Cognito','**1 · Amazon Cognito**\nUser pool',408,261,236,126,'logos:aws-cognito','Identity','Authenticates the user and issues tokens.',
  `For API Gateway REST APIs, ensure the Cognito user-pool authorizer and method configuration match the chosen token and required scopes. ${COG}`,{Scope:'Regional',Path:'Identity'});
 icon(m,'CloudFront','**2 · Amazon CloudFront**\nGlobal edge delivery',329,491,239,131,'logos:aws-cloudfront','Cloud',
  'Routes static asset and API requests to distinct origins.',`Cache static assets appropriately. Make authenticated API forwarding and cache behaviour explicit; do not assume authenticated responses are safe to cache. ${WEB}`,{Scope:'Global',Path:'Edge'});
 icon(m,'S3','**3 · Amazon S3**\nHTML, CSS, JS, images',1070,258,320,126,'logos:aws-s3','Static',
  'Hosts the static website assets behind CloudFront.',`Figure 6 states secure delivery via CloudFront. A common implementation extension is private S3 REST origin access via OAC; that extension is not required by the figure wording. ${CF}`,{Scope:'Regional',Path:'Static'});
 icon(m,'Gateway','**4 · API Gateway**\nREST + authorizer',669,558,248,133,'logos:aws-api-gateway','Api',
  'Checks the configured Cognito token before forwarding allowed requests.',`Client passes its token on protected routes. Configure correct header forwarding across the CDN and avoid accidental cache sharing. ${COG}`,{Scope:'Regional',Path:'API'});
 icon(m,'Lambda','**5 · AWS Lambda**\nCRUD business logic',990,558,216,133,'logos:aws-lambda','Api',
  'Implements business logic and reads or writes the table.','Treat object-level authorization and the function’s data permissions as separate controls from login.',{Scope:'Regional',Path:'API'});
 icon(m,'DynamoDB','**6 · DynamoDB**\nApplication data',1301,558,212,133,'logos:aws-dynamodb','Api',
  'Stores application records.','Match keys to access patterns; do not assume data model, multi-Region replication or backup policy from Figure 6.',{Scope:'Regional',Path:'API'});
 edge(m,'Login','Client','Cognito','Sign-in / token',indigo,'north','west',{direction:'both',borderWidth:2.8});
 edge(m,'WebRequest','Client','CloudFront','HTTPS',blue,'east','west',{borderWidth:3});
 edge(m,'Assets','CloudFront','S3','Static origin',teal,'north','west',{borderWidth:2.8,waypoints:[{x:448.5,y:445},{x:863,y:445},{x:863,y:290}]});
 edge(m,'ApiRequest','CloudFront','Gateway','REST + token',blue,'east','west',{borderWidth:3});
 edge(m,'Invoke','Gateway','Lambda','Invoke',blue,'east','west',{borderWidth:3});
 edge(m,'CRUD','Lambda','DynamoDB','Read / write',teal,'east','west',{borderWidth:3});
 heading(m,'Authorization','**Control check**  ·  reject invalid tokens before Lambda runs',651,694,876,46,'Api',
  'A successful Cognito login is not the same as authorization to every record. Review application rules separately.');
 zone(m,'Review','DESIGN REVIEW  /  ILLUSTRATIVE CHECKS, NOT ADDITIONAL INFRASTRUCTURE',26,811,1540,181,'#fff5e8',amber,null,'These prompts extend the reference diagram for review; they are not additional Figure 6 nodes.');
 review(m,'OriginAccess','**01 · Keep origin private**\nConsider CloudFront OAC',55,875,333,`Use OAC for a supported S3 REST origin and restrict bucket policy to the intended distribution. ${CF}`,amber);
 review(m,'AuthCache','**02 · Protect private responses**\nForward token; check caching',421,875,350,'Prefer no caching on private API behavior unless the cache key and response policy explicitly prevent sharing between users.',amber);
 review(m,'LeastPrivilege','**03 · Restrict write access**\nScope the function’s role',804,875,343,'Allow database actions needed by the function and verify access to the intended table or indexes only.',amber);
 review(m,'Observe','**04 · Prove the failure paths**\nReview 401/403, 429 and 5xx',1181,875,350,'Check the actual access, throttling and error behaviour rather than relying on the service list. Account for browser-visible failures.',amber);
 save('aws-serverless',m);
}
