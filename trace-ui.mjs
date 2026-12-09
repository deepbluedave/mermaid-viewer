import {identityText} from './core.mjs?v=editor-five-1';
import {traceFlow, traceVisibleObjects} from './trace-flow.mjs?v=editor-five-1';

export function createTracePanel({panel, world, read, returnFocus}) {
  const source = panel.querySelector('#trace-source');
  const target = panel.querySelector('#trace-target');
  const summary = panel.querySelector('#trace-summary');
  let identity, optionKey = '', showing = false;
  const resultText = text => { if (summary.textContent !== text) summary.textContent = text; };
  function render() {
    const scene = world.querySelector('#diagram-scene');
    const {model, documentId} = read();
    if (documentId !== identity) {
      if (identity !== undefined) { source.value = ''; target.value = ''; }
      identity = documentId;
    }
    if (panel.hidden) {
      if (!showing) return;
      showing = false;
    } else showing = true;
    const objects = [...model.nodes, ...model.zones];
    if (!panel.hidden) {
      const options = objects.map(n => [n.id, identityText(n)]);
      const next = JSON.stringify(options);
      if (optionKey !== next) {
        optionKey = next;
        for (const field of [source, target]) {
          const selected = field.value;
          field.replaceChildren(new Option('Choose an object…', ''), ...options.map(([id,label]) => new Option(label === id ? id : label + ' (' + id + ')', id)));
          field.value = options.some(([id]) => id === selected) ? selected : '';
        }
      }
    }
    let result;
    if (panel.hidden || !source.value || !target.value) resultText('Choose a source and target to highlight their flow.');
    else if (source.value === target.value) resultText('Choose two different objects.');
    else {
      result = traceFlow(model, source.value, target.value);
      if (!result.found) resultText('No route follows the arrows from source to target.');
    }
    const objectEls = [...(scene?.querySelectorAll('[data-object-id]') ?? [])];
    const nodeMap = result?.found ? traceVisibleObjects(model, result.nodeIds) : null;
    const edgeIds = new Set(result?.edgeIds);
    if (nodeMap) {
      const visibleEdges = new Set(objectEls.filter(el => el.dataset.kind === 'edge').map(el => el.dataset.objectId));
      const hidden = result.edgeIds.some(id => !visibleEdges.has(id)) || result.nodeIds.some(id => nodeMap.endpoints.get(id) !== id);
      const count = result.edgeIds.length;
      resultText(count + (count === 1 ? ' connection' : ' connections') + ' in the flow.' + (hidden ? ' Part of it is inside a collapsed container.' : ''));
    }
    for (const el of objectEls) {
      const id = el.dataset.objectId;
      const active = nodeMap ? el.dataset.kind === 'edge' ? edgeIds.has(id) : nodeMap.projected.has(id) : false;
      el.classList.toggle('trace-active', active);
      el.classList.toggle('trace-dimmed', Boolean(nodeMap && !active));
      el.classList.toggle('trace-endpoint', Boolean(nodeMap && el.dataset.kind !== 'edge' && (nodeMap.endpoints.get(source.value) === id || nodeMap.endpoints.get(target.value) === id)));
    }
  }
  function close() { panel.hidden = true; render(); returnFocus(); }
  function open() {
    panel.hidden = false;
    render();
    const {selection} = read();
    const [selected] = selection;
    if (!source.value && selection.size === 1 && [...source.options].some(option => option.value === selected)) {
      source.value = selected;
      render();
    }
    (source.value ? target : source).focus({preventScroll:true});
  }
  source.addEventListener('change', render);
  target.addEventListener('change', render);
  panel.querySelector('#trace-close').addEventListener('click', close);
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });
  return {open, render};
}
