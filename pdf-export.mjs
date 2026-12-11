import { validateNodeLink } from './node-links.mjs';

const encoder = new TextEncoder();
const PAGE_SHORT = 595.28;
const PAGE_LONG = 841.89;
const MARGIN = 24;
const PIXELS_PER_POINT = 4;

const finite = Number.isFinite;
const pdfNumber = value => String(Math.round(value * 10000) / 10000);

export function fitPdfPage(viewBox) {
  const { x, y, width, height } = viewBox;
  if (![x,y,width,height].every(finite) || width <= 0 || height <= 0) {
    throw new Error('PDF export could not measure this diagram.');
  }
  const landscape = width >= height;
  const pageWidth = landscape ? PAGE_LONG : PAGE_SHORT;
  const pageHeight = landscape ? PAGE_SHORT : PAGE_LONG;
  const scale = Math.min((pageWidth - 2 * MARGIN) / width, (pageHeight - 2 * MARGIN) / height);
  const drawWidth = width * scale, drawHeight = height * scale;
  return { pageWidth, pageHeight, drawWidth, drawHeight, scale,
    left: (pageWidth - drawWidth) / 2, bottom: (pageHeight - drawHeight) / 2 };
}

function uriHex(uri) {
  return Array.from(encoder.encode(uri), b => b.toString(16).padStart(2,'0')).join('');
}

export function pdfLinkRects(viewBox, fit, links = []) {
  const annotations = [];
  for (const link of links) {
    if (!link) continue;
    const { x, y, width, height } = link;
    if (![x,y,width,height].every(finite) || width <= 0 || height <= 0) continue;
    let uri;
    try { uri = validateNodeLink(link.url).href; } catch { continue; }
    const minX = Math.max(x, viewBox.x), maxX = Math.min(x + width, viewBox.x + viewBox.width);
    const minY = Math.max(y, viewBox.y), maxY = Math.min(y + height, viewBox.y + viewBox.height);
    if (minX >= maxX || minY >= maxY) continue;
    const px = value => fit.left + (value - viewBox.x) * fit.scale;
    const py = value => fit.bottom + (viewBox.y + viewBox.height - value) * fit.scale;
    annotations.push({ uri, rect: [px(minX), py(maxY), px(maxX), py(minY)] });
  }
  return annotations;
}

// The browser rasterizes the same self-contained SVG Studio exports (including
// fonts, icon viewBoxes, clips, and manually authored paths). Compress the
// opaque RGB samples losslessly and attach real PDF links over the artwork.
async function compressRgb(canvas, context) {
  const { width, height } = canvas;
  const rgba = context.getImageData(0,0,width,height).data;
  // PNG's Up predictor makes rows of the diagram's mostly flat colors small
  // without making text and connectors fuzzy as JPEG compression would.
  const stride = 1 + width * 3, rgb = new Uint8Array(stride * height);
  let input = 0, output = 0;
  for (let y=0; y<height; y++) {
    rgb[output++] = 2;
    for (let x=0; x<width; x++,input+=4) {
      const last = input - width * 4;
      for (let c=0;c<3;c++) rgb[output++] = rgba[input+c] - (y ? rgba[last+c] : 0);
    }
  }
  const stream = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()),
    dictionary: '/Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ' + width + ' >>' };
}

function toJpeg(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(async blob => {
    if (!blob || blob.type !== 'image/jpeg') return reject(new Error('PDF export could not encode the diagram.'));
    try { resolve({ bytes: new Uint8Array(await blob.arrayBuffer()), dictionary: '/Filter /DCTDecode' }); }
    catch (error) { reject(error); }
  }, 'image/jpeg', 0.98));
}

export function diagramPdf(image, viewBox, links = [], title = '') {
  const fit = fitPdfPage(viewBox);
  const annotations = pdfLinkRects(viewBox, fit, links);
  const parts = [];
  let offset = 0;
  const put = data => {
    if (typeof data === 'string') data = encoder.encode(data);
    offset += data.byteLength;
    parts.push(data);
  };
  const offsets = [0];
  const object = (...body) => {
    const number = offsets.length;
    offsets.push(offset);
    put(number + ' 0 obj\n');
    body.forEach(put);
    put('\nendobj\n');
  };
  const streamObject = (dictionary, data) => object('<< /Length ' + data.byteLength + ' ' + dictionary + ' >>\nstream\n', data, '\nendstream');
  put('%PDF-1.4\n');
  put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  const refs = annotations.map((_, index) => (index + 6) + ' 0 R').join(' ');
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pdfNumber(fit.pageWidth) + ' ' + pdfNumber(fit.pageHeight) +
    '] /Resources << /XObject << /Diagram 4 0 R >> >> /Contents 5 0 R' + (refs ? ' /Annots [' + refs + ']' : '') + ' >>');
  streamObject('/Type /XObject /Subtype /Image /Width ' + image.width + ' /Height ' + image.height
    + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 ' + image.dictionary, image.bytes);
  streamObject('', encoder.encode('q\n' + [fit.drawWidth,0,0,fit.drawHeight,fit.left,fit.bottom].map(pdfNumber).join(' ') + ' cm\n/Diagram Do\nQ'));
  for (const { uri, rect } of annotations) {
    object('<< /Type /Annot /Subtype /Link /Rect [' + rect.map(pdfNumber).join(' ') +
      '] /Border [0 0 0] /A << /S /URI /URI <' + uriHex(uri) + '> >> >>');
  }
  const info = typeof title === 'string' && title.trim() ? offsets.length : null;
  if (info) {
    // PDF metadata strings use UTF-16BE with a byte-order marker.
    const text = title.trim().slice(0,256);
    let hex = 'feff';
    for (let i=0; i<text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4,'0');
    object('<< /Title <' + hex + '> >>');
  }
  const xref = offset;
  put('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const position of offsets.slice(1)) put(String(position).padStart(10,'0') + ' 00000 n \n');
  put('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R' + (info ? ' /Info ' + info + ' 0 R' : '') + ' >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}

export async function exportDiagramPdf(svg, { links = [], title = '' } = {}) {
  const markup = typeof svg === 'string' ? svg : typeof svg?.text === 'string' ? svg.text :
    new XMLSerializer().serializeToString(svg);
  const root = new DOMParser().parseFromString(markup,'image/svg+xml').documentElement;
  if (root.localName !== 'svg' || !root.hasAttribute('viewBox')) throw new Error('PDF export requires a measured SVG diagram.');
  const dimensions = root.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number);
  if (dimensions.length !== 4) throw new Error('PDF export could not measure this diagram.');
  const [x,y,width,height] = dimensions;
  const viewBox = { x,y,width,height };
  const fit = fitPdfPage(viewBox);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1,Math.round(fit.drawWidth * PIXELS_PER_POINT));
  canvas.height = Math.max(1,Math.round(fit.drawHeight * PIXELS_PER_POINT));
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!context) throw new Error('PDF export could not create a browser canvas.');
  // Set the SVG viewport to target resolution before decoding to avoid
  // upscaling a lower-resolution browser SVG image cache.
  root.setAttribute('width',canvas.width);
  root.setAttribute('height',canvas.height);
  root.setAttribute('preserveAspectRatio','none');
  const artwork = new XMLSerializer().serializeToString(root);
  const url = URL.createObjectURL(new Blob([artwork], { type:'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    context.fillStyle = '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const data = typeof CompressionStream === 'function' ?
      await compressRgb(canvas,context) : await toJpeg(canvas);
    return diagramPdf({ width:canvas.width, height:canvas.height, ...data },viewBox,links,title);
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 1;
  }
}
