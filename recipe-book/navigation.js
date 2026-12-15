'use strict';
// IDs belong to the content; offsets count its pages in reading order, not PDF numbers.
const RecipeNavigation=(()=>{
 function buildIndex(pages){
  const byPage=new Map(),byId=new Map();
  for(const page of pages){
   const kind=page.recipe_id?'recipe_id':'section_id',id=page[kind];
   if(!id)throw Error('Missing reading ID on page '+page.number);
   const key=kind+'='+id;
   if(!byId.has(key))byId.set(key,[]);
   const group=byId.get(key);
   byPage.set(page.number,{kind,id,offset:group.length});group.push(page.number);
  }
  function hashForPage(number){
   const entry=byPage.get(number);
   return entry?`#${entry.kind}=${encodeURIComponent(entry.id)}&page_offset=${entry.offset}`:'#cover';
  }
  function pageFromHash(hash){
   // Old bookmarks and source-PDF references still resolve, then get canonicalized.
   const legacy=hash.match(/^#page=(\d+)$/);
   if(legacy)return byPage.has(Number(legacy[1]))?Number(legacy[1]):0;
   const params=new URLSearchParams(hash.replace(/^#/,''));
   const kind=params.has('recipe_id')?'recipe_id':'section_id';
   if(params.has('recipe_id')&&params.has('section_id'))return 0;
   const group=byId.get(kind+'='+params.get(kind));
   if(!group)return 0;
   const raw=params.get('page_offset')??'0';
   const offset=/^\d+$/.test(raw)?Number(raw):0;
   // A shortened recipe keeps an old deep link within that recipe.
   return group[Math.min(offset,group.length-1)];
  }
  return {hashForPage,pageFromHash};
 }
 return {buildIndex};
})();
if(typeof module!=='undefined')module.exports=RecipeNavigation;
