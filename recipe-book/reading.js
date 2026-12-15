'use strict';
// Recipe presentation is derived from reading order, never stored with the content.
const RecipeReading=(()=>{
 const normalize=text=>String(text||'').replace(/\s*\((?:V|VEGAN)\)\s*$/i,'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 function groupPages(pages){
  const runs=[];
  for(const page of pages){
   const key=page.recipe_id?'recipe:'+page.recipe_id:page.section_id?'section:'+page.section_id:JSON.stringify([normalize(page.chapter),normalize(page.title)]);
   const previous=runs[runs.length-1];
   if(previous?.key===key)previous.pages.push(page);
   else runs.push({key,pages:[page]});
  }
  return runs;
 }
 function orderPages(book){
  const groups=groupPages(book.pages),byPage=new Map();
  for(const group of groups)for(const page of group.pages)byPage.set(page.number,group);
  const ordered=new Set();
  for(const item of book.outline){const group=byPage.get(item.page);if(group)ordered.add(group);}
  // Preserve any content not yet listed in the contents rather than dropping it.
  for(const group of groups)ordered.add(group);
  return [...ordered].flatMap(group=>group.pages);
 }
 function joinSection(pages,name){
  const blocks=[];
  for(const page of pages){
   const next=page.sections?.[name]||[],previous=blocks.at(-1),first=next[0];
   // Only rejoin confirmed source fragments. Lowercase text can also be a
   // separate ingredient (e.g. "salt, to taste"), so never guess from wording.
   const continues=previous&&first?.continuesPrevious&&previous.type===first.type&&['paragraph','ingredient'].includes(first.type);
   if(continues){
    blocks[blocks.length-1]={...previous,text:previous.text+' '+first.text,spans:[...previous.spans,{text:' '},...first.spans]};
    blocks.push(...next.slice(1));
   }else blocks.push(...next);
  }
  return blocks;
 }
 function buildReaderPages(pages){
  const readerPages=[],pageTargets=new Map();
  for(const group of groupPages(pages)){
   const textPages=group.pages.filter(page=>page.recipe),first=textPages[0];
   const sections=[...new Set(textPages.flatMap(page=>Object.keys(page.sections||{})))];
   const recipe=first&&{...first,
    sections:Object.fromEntries(sections.map(name=>[name,joinSection(textPages,name)])),
    images:textPages.flatMap(page=>page.images||[]),
    additionalSections:textPages.flatMap(page=>page.additionalSections||[])
   };
   for(const page of group.pages){
    // Old text-continuation links open the complete recipe. Photo links keep
    // their original targets and offsets; source data and IDs stay untouched.
    pageTargets.set(page.number,page.recipe?first.number:page.number);
    if(page===first)readerPages.push(recipe);
    else if(!page.recipe)readerPages.push(page);
   }
  }
  return {pages:readerPages,pageTargets};
 }
 function buildPageStyles(pages){
  const runs=groupPages(pages);
  const styles=new Map();
  let recipeIndex=0;
  for(const run of runs){
   if(!run.pages.some(page=>page.recipe))continue;
   const tone=recipeIndex++%2;
   run.pages.forEach((page,index)=>styles.set(page.number,{tone,start:index===0,recipe:run.pages[0].number}));
  }
  return styles;
 }
 return {groupPages,orderPages,buildReaderPages,buildPageStyles};
})();
if(typeof module!=='undefined')module.exports=RecipeReading;
