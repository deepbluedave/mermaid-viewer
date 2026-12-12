// Application appearance is a browser preference, never diagram metadata.
export const chromeChoices=Object.freeze([['system','Follow system'],['light','Light'],['dark','Dark']]);
const preferenceKey='diagram-studio-chrome';
export function createAppChrome(root,media,storage){
  const valid=value=>chromeChoices.some(([key])=>key===value);
  let mode='system';
  try{const saved=storage().getItem(preferenceKey);if(valid(saved))mode=saved;}catch{}
  const apply=()=>{root.dataset.chrome=mode==='system'?(media.matches?'dark':'light'):mode;};
  media.addEventListener('change',apply);
  apply();
  return {
    get mode(){return mode;},
    set(modeValue){
      if(!valid(modeValue))return;
      mode=modeValue;apply();
      try{storage().setItem(preferenceKey,mode);}catch{}
    }
  };
}
