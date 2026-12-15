'use strict';
const RecipeRelease=(()=>{
 function relativeTime(updatedAt,now=Date.now()){
  const timestamp=Date.parse(updatedAt);
  if(!Number.isFinite(timestamp))return null;
  const minutes=Math.max(0,Math.floor((now-timestamp)/60000));
  if(minutes===0)return 'just now';
  const days=Math.floor(minutes/1440),remaining=minutes%1440;
  const mins=count=>`${count} ${count===1?'min':'mins'}`;
  if(!days)return `${mins(minutes)} ago`;
  return `${days} ${days===1?'day':'days'}${remaining?` and ${mins(remaining)}`:''} ago`;
 }
 return {relativeTime};
})();
if(typeof module!=='undefined')module.exports=RecipeRelease;
