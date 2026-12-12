import {nodeMetrics} from './core.mjs?v=label-icons-1';

export function canFitLabelHeight(node){
  return Boolean(node&&!node.container&&['rectangle','rounded'].includes(node.shape));
}

// Fit the displayed label or description at the current width. An unbreakable
// word may need a wider frame; never silently resize the column or move a card.
export function fitLabelHeight(node,fontSize){
  if(!canFitLabelHeight(node))throw new Error('Choose a rectangular node, not a container.');
  const width=node.width;
  const {width:neededWidth,height}=nodeMetrics({...node,manualSize:{width,height:1}},fontSize);
  if(neededWidth>width+1e-7)throw new Error('This text needs a wider node. Increase the width or use Fit to label.');
  if(Math.abs(height-node.height)<=1e-7)return false;
  node.height=height;
  node.manualSize={width,height};
  return true;
}
