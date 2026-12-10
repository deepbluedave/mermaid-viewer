// Union of connections on forward walks from source to target. Two bounded
// reachability passes avoid enumerating routes; cycles on a valid walk count.
export function traceFlow(model, sourceId, targetId) {
  const objects = [...model.nodes, ...model.zones];
  const forward = new Map(objects.map(({id}) => [id, []]));
  const backward = new Map(objects.map(({id}) => [id, []]));
  if (!forward.has(sourceId) || !forward.has(targetId)) {
    throw new Error('Choose a source and target node or zone in this diagram.');
  }
  if (sourceId === targetId) throw new Error('Choose two different objects to trace a flow.');
  const arcs = [];
  const connect = (edgeId, from, to) => {
    arcs.push({edgeId, from, to});
    forward.get(from).push(to);
    backward.get(to).push(from);
  };
  for (const {id, source, target, direction} of model.edges) {
    if (direction === 'none') continue;
    connect(id, source, target);
    if (direction === 'both') connect(id, target, source);
  }
  const reachable = (graph, first) => {
    const seen = new Set([first]);
    const next = [first];
    while (next.length) {
      for (const id of graph.get(next.pop())) {
        if (!seen.has(id)) { seen.add(id); next.push(id); }
      }
    }
    return seen;
  };
  const fromSource = reachable(forward, sourceId);
  if (!fromSource.has(targetId)) return {found:false, nodeIds:[], edgeIds:[]};
  const toTarget = reachable(backward, targetId);
  const used = new Set(arcs.filter(({from,to}) => fromSource.has(from) && toTarget.has(to)).map(({edgeId}) => edgeId));
  return {
    found:true,
    nodeIds:objects.filter(({id}) => fromSource.has(id) && toTarget.has(id)).map(({id}) => id),
    edgeIds:model.edges.filter(({id}) => used.has(id)).map(({id}) => id)
  };
}

// Mark their visible representative when a route passes inside a collapsed
// container. The underlying graph, not display-projected edges, is traced.
export function traceVisibleObjects(model, nodeIds) {
  const lookup = new Map([...model.nodes, ...model.zones].map(n => [n.id, n]));
  const projected = new Set(), endpoints = new Map();
  for (const id of nodeIds) {
    let representative = id;
    for (let n = lookup.get(id); n; n = lookup.get(n.parentId)) {
      if (n.collapsed) representative = n.id;
    }
    projected.add(representative);
    endpoints.set(id, representative);
  }
  return {projected, endpoints};
}

// A deterministic shortest witness is useful for narrating a trace. The full
// trace still highlights every directed connection, including parallel paths.
export function traceWitness(model, sourceId, targetId) {
  const next = new Map([...model.nodes,...model.zones].map(({id})=>[id,[]]));
  if (!next.has(sourceId) || !next.has(targetId) || sourceId===targetId) return [];
  for (const edge of model.edges) {
    if (edge.direction==='none') continue;
    next.get(edge.source)?.push(edge.target);
    if (edge.direction==='both') next.get(edge.target)?.push(edge.source);
  }
  const parent = new Map([[sourceId,null]]), queue = [sourceId];
  for (let i=0;i<queue.length&&!parent.has(targetId);i++) for (const to of next.get(queue[i])||[]) {
    if (parent.has(to)) continue;
    parent.set(to,queue[i]); queue.push(to);
  }
  if (!parent.has(targetId)) return [];
  const path=[];for(let id=targetId;id!==null;id=parent.get(id))path.push(id);
  return path.reverse();
}
