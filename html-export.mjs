const htmlEscape=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

// Keep artwork inside an image document, not inline in the HTML DOM.
// SVG image mode disables scripts, links and external resources. Encode
// bytes (not JS characters) to preserve labels in any language.
function imageData(svg){
  const bytes=new TextEncoder().encode(svg);
  let binary='';
  for(let i=0;i<bytes.length;i+=0x4000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
  return 'data:image/svg+xml;base64,'+btoa(binary);
}

export function diagramHtml({text,width,height},diagramTitle='Diagram'){
  if(typeof text!=='string'||!text.trim()||![width,height].every(n=>Number.isFinite(n)&&n>0)){
    throw new Error('Could not measure the diagram for HTML export.');
  }
  const title=htmlEscape(String(diagramTitle).trim()||'Diagram');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<style>
:root{color-scheme:light;background:#f3f6fa;color:#1a2c43;font-family:system-ui,sans-serif}
body{margin:0}
main{max-width:100rem;margin:0 auto;padding:clamp(.75rem,2vw,2rem)}
h1{font-size:clamp(1.25rem,2.6vw,2rem);margin:0 0 .75rem;overflow-wrap:anywhere;line-height:1.2}
figure{margin:0;border:1px solid #cbd6e3;background:#fff;border-radius:.5rem;padding:.5rem}
img{display:block;max-width:100%;width:auto;height:auto;margin:auto}
@media screen and (min-width:700px){img{max-height:max(300px,calc(100vh - 8rem))}}
@media print{:root{background:white}main,figure{padding:0;border:0}figure{break-inside:avoid}img{max-height:85vh}}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<figure><img src="${imageData(text)}" width="${Math.ceil(width)}" height="${Math.ceil(height)}" alt="Diagram: ${title}"></figure>
</main>
</body>
</html>
`;
}
