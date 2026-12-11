// The viewport is saved with the diagram, but moving it is not an edit.
export function projectContentKey(text){
  const project=JSON.parse(text);
  if(project.settings)delete project.settings.view;
  return JSON.stringify(project);
}
const labels={new:'New diagram',example:'Example copy',imagined:'Agent-authored diagram',git:'Imported from Git',mermaid:'Mermaid import',copy:'Opened copy',recovery:'Recovered copy'};
export function describeDocument(file,origin={},draft=false){
  const kind=file.connected?'local':origin.kind||'new';
  const source=kind==='local'?'Local project':labels[kind]||labels.copy;
  const title=(!file.connected&&origin.title)||file.name.replace(/(?:\.mermaid-project|\.diagram)?\.(?:json|mmd|mermaid)$/i,'');
  const state=file.saving||file.paused?file.label:draft?'Source draft pending':file.dirty?(origin.initialKey&&projectContentKey(file.text)===origin.initialKey?'Local save needed':'Unsaved edits'):file.downloaded?'Copy downloaded':file.connected?'Saved':'No unsaved edits';
  const saveHint=file.connected?'Save updates this local file.':kind==='git'?'Save makes a local project; it does not update GitHub.':kind==='example'?'Save makes a local project; the gallery example is unchanged.':'Save creates a local editable project.';
  return {kind,title,source,state,saveHint};
}
