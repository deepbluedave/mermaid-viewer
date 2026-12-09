import {copy, containerContentBox, diagramFontSize, items, nodeMetrics, validateModel} from './core.mjs?v=editor-five-1';

const colorsAndBorders = ['backgroundColor', 'fontColor', 'borderColor', 'borderWidth', 'borderStyle'];
const shapeFields = ['shape', 'icon', 'iconForm', 'iconPosition', 'iconSize'];
function assignFields(target, source, fields) {
  for (const field of fields) {
    if (source[field] === undefined) delete target[field];
    else target[field] = source[field];
  }
}
function fitsUnchanged(model, node) {
  const {x, y, width, height} = node, epsilon = 1e-6;
  if (node.shape === 'circle' && Math.abs(width - height) > epsilon) return false;
  if (node.shape === 'diamond' && (width < 80 || height < 60)) return false;
  // Compute whether the destination content fits its existing rectangle. This
  // temporary constraint never becomes a manual size preference on the target.
  const metrics = nodeMetrics({...node, manualSize: {width, height}}, diagramFontSize(model));
  if (metrics.width > width + epsilon || metrics.height > height + epsilon) return false;
  if (!node.container) return true;
  const box = containerContentBox(model, node);
  return items(model).filter(child => child.parentId === node.id).every(child =>
    child.x >= box.x - epsilon && child.y >= box.y - epsilon &&
    child.x + child.width <= box.x + box.width + epsilon &&
    child.y + child.height <= box.y + box.height + epsilon
  ) && x <= box.x && y <= box.y;
}

export function copyAppearance(original, sourceId, targetIds) {
  const source = original.nodes.find(node => node.id === sourceId);
  if (!source) throw new Error('Select an existing source node for Format Painter.');
  const targets = Array.isArray(targetIds) ? [...new Set(targetIds)] : [];
  const model = copy(original), byId = new Map(model.nodes.map(node => [node.id, node]));
  if (!targets.length || targetIds.length > 500 || targets.some(id => id === sourceId || !byId.has(id))) {
    throw new Error('Select between 1 and 500 existing target nodes other than the source.');
  }
  const affected = [], shapeSkipped = [];
  for (const id of targets) {
    const node = byId.get(id), before = JSON.stringify(node), candidate = {...node};
    assignFields(node, source, colorsAndBorders);
    assignFields(candidate, source, shapeFields);
    if (shapeFields.some(field => candidate[field] !== node[field])) {
      if (fitsUnchanged(model, candidate)) assignFields(node, source, shapeFields);
      else shapeSkipped.push(id);
    }
    if (JSON.stringify(node) !== before) affected.push(id);
  }
  return {model: validateModel(model), affected, shapeSkipped};
}
