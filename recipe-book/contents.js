'use strict';
// Navigation data only. The sidebar and cover render this model independently.
const RecipeContents=(()=>{
 const shortcuts=['Chicken','Beef','Fish'].map(label=>({label,ingredient:label.toLowerCase(),href:'#search='+encodeURIComponent('ingredient:'+label.toLowerCase())}));
 const sentenceCase=text=>text===text.toUpperCase()?text.toLowerCase().replace(/^./,c=>c.toUpperCase()):text;
 function page(item,navigation){
  const marker=item.title.match(/\s*\((V|VEGAN)\)\s*$/i);
  return {kind:'page',page:item.page,href:navigation.hashForPage(item.page),label:sentenceCase(marker?item.title.slice(0,marker.index):item.title),marker:marker?marker[1]:null};
 }
 function buildModel(book,navigation){
  const positions=new Map(book.pages.map((p,index)=>[p.number,index]));
  const entries=[];
  for(let i=0;i<book.outline.length;i++){
   const item=book.outline[i];if(item.depth>0)continue;
   const children=[];
   while(i+1<book.outline.length&&book.outline[i+1].depth>0)children.push(page(book.outline[++i],navigation));
   if(children.length){
    const end=positions.get(book.outline[i+1]?.page)??book.pages.length;
    const members=book.pages.slice(positions.get(item.page),end).map(p=>p.number);
    entries.push({kind:'chapter',label:sentenceCase(item.title),start:item.page,members,children:[page({...item,title:'Chapter opening'},navigation),...children]});
   }else entries.push(page(item,navigation));
  }
  const outlineByPage=new Map(book.outline.map(item=>[item.page,item]));
  const recipes=new Map();
  for(const source of book.pages){
   if(source.recipe&&source.recipe_id&&!recipes.has(source.recipe_id))recipes.set(source.recipe_id,page(outlineByPage.get(source.number)||{page:source.number,title:source.title},navigation));
  }
  return {shortcuts,entries,recipes};
 }
 function recentItems(model,ids){return ids.map(id=>model.recipes.get(id)).filter(Boolean);}
 return {buildModel,recentItems};
})();
if(typeof module!=='undefined')module.exports=RecipeContents;
