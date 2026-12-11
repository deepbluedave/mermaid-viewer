export const MAX_NODE_LINK_LENGTH=2048;
const invalid='Enter a complete http:// or https:// URL without spaces or sign-in details.';
export function validateNodeLink(value){
 if(typeof value!=='string'||!value.length||value.length>MAX_NODE_LINK_LENGTH||/[\s\p{Cc}\p{Cf}\\]/u.test(value)||!/^https?:\/\/[^/?#]+/i.test(value))throw new Error(invalid);
 let url;
 try{url=new URL(value);}catch{throw new Error(invalid);}
 if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password||value.match(/^https?:\/\/([^/?#]+)/i)?.[1].includes('@'))throw new Error(invalid);
 return url;
}
