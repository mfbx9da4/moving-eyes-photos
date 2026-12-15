'use strict';
const RecipeMemory=(()=>{
 const key='david-and-gaby-recipe-book:reading:v1';
 function create(pages,navigation,getStorage=()=>window.localStorage){
  const byPage=new Map(pages.map(page=>[page.number,page]));
  const recipes=new Map();
  for(const page of pages){
   if(!page.recipe_id)continue;
   if(!recipes.has(page.recipe_id))recipes.set(page.recipe_id,[]);
   recipes.get(page.recipe_id).push(page.number);
  }
  let saved;
  try{saved=JSON.parse(getStorage().getItem(key));}catch{}
  const validId=id=>typeof id==='string'&&recipes.has(id);
  const recent=Array.isArray(saved?.recent)?[...new Set(saved.recent.filter(validId))].slice(0,5):[];
  let last=null;
  if(validId(saved?.last?.recipeId)){
   const offset=Number.isSafeInteger(saved.last.pageOffset)&&saved.last.pageOffset>=0?saved.last.pageOffset:0;
   last={recipeId:saved.last.recipeId,pageOffset:Math.min(offset,recipes.get(saved.last.recipeId).length-1)};
  }
  let state={last,recent};
  function rememberPage(number,{clicked=false}={}){
   const id=byPage.get(number)?.recipe_id;
   if(!validId(id))return false;
   const next={last:{recipeId:id,pageOffset:recipes.get(id).indexOf(number)},recent:clicked?[id,...state.recent.filter(previous=>previous!==id)].slice(0,5):state.recent};
   if(JSON.stringify(next)===JSON.stringify(state))return false;
   const recentChanged=JSON.stringify(next.recent)!==JSON.stringify(state.recent);
   state=next;
   // Write as reading changes; mobile termination need not fire unload events.
   // Storage can be unavailable or full. Reading still works in this session.
   try{getStorage().setItem(key,JSON.stringify(state));}catch{}
   return recentChanged;
  }
  function startPage(hash){
   // Explicit recipe, cover, section and search links always take precedence.
   if(hash&&hash!=='#')return navigation.pageFromHash(hash);
   return state.last?recipes.get(state.last.recipeId)[state.last.pageOffset]:0;
  }
  return {rememberPage,startPage,recentIds:()=>[...state.recent]};
 }
 return {create,key};
})();
if(typeof module!=='undefined')module.exports=RecipeMemory;
