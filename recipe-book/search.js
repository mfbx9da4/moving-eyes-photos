'use strict';
// The book is already in memory. Index it once; queries never leave the browser.
const RecipeSearch = (() => {
 const weights = {title:14, ingredients:7, intro:3, method:2, notes:1, chapter:1};
 const stopWords = new Set(['a','an','and','the','with','of','in','to','for','on','or']);
 const cleanTitle = text => text.replace(/\s*\((?:V|VEGAN)\)\s*$/i,'').trim();
 const fold = text => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const words = text => Array.from(text.matchAll(/[\p{L}\p{N}]+/gu), m => ({value:fold(m[0]), start:m.index, end:m.index+m[0].length}));
 const sentenceCase = text => text === text.toUpperCase() ? text.toLowerCase().replace(/^./, c=>c.toUpperCase()) : text;
 function field(text, name){return {text, name, tokens:words(text), weight:weights[name]};}
 function parseQuery(query){
  const ingredients=[];
  let text=query.replace(/(^|\s)ingredient:\s*(?:"([^"\n]+)"|'([^'\n]+)'|([^\s"']+))(?=\s|$)/gi,(_,space,quoted,single,bare)=>{
   const value=fold((quoted||single||bare).trim()).replace(/\s+/g,' ');
   if(value&&!ingredients.includes(value))ingredients.push(value);
   return space;
  });
  const incomplete=/(^|\s)ingredient:(?:\s*|\s*["'][^"']*)$/i.test(text);
  if(incomplete)text=text.replace(/(^|\s)ingredient:(?:\s*|\s*["'][^"']*)$/i,' ');
  return {text:text.trim().replace(/\s+/g,' '),ingredients,incomplete};
 }
 const formatFilter=value=>'ingredient:'+( /\s/.test(value)?JSON.stringify(value):value);
 const singular=value=>value.length>3&&value.endsWith('s')&&!value.endsWith('ss')?value.slice(0,-1):value;
 const ingredientGroups={
  fish:new Set([
   'fish','salmon','cod','tuna','haddock','hake','trout','pollock','mackerel','sardine','anchovy','anchovie','monkfish','seabass','bass','bream','halibut','herring','sole','plaice',
   'shellfish','seafood','prawn','shrimp','crab','lobster','langoustine','crayfish','crawfish','scampi','mussel','clam','cockle','oyster','scallop','whelk','winkle','periwinkle','abalone','squid','calamari','octopus','octopuses','cuttlefish'
  ].map(singular)),
  beef:new Set(['beef','sirloin','rump','ribeye','brisket'])
 };
 function matchIngredient(doc,value){
  const terms=words(value).map(t=>singular(t.value)),matches=new Map();
  if(!terms.length)return null;
  const group=terms.length===1?ingredientGroups[terms[0]]:null;
  for(const line of doc.ingredientLines){
   if(group){
    for(let i=0;i<line.tokens.length;i++){
     const word=line.tokens[i].value,normal=singular(word);
     if(!group.has(normal))continue;
     // Seafood seasonings alone and oyster mushrooms are not fish dishes.
     const next=singular(line.tokens[i+1]?.value||'');
     if(group===ingredientGroups.fish&&(['sauce','stock','paste'].includes(next)||(normal==='oyster'&&next==='mushroom')))continue;
     matches.set(word,1);
    }
   }else if(terms.every(term=>line.tokens.some(t=>singular(t.value)===term))){
    for(const token of line.tokens)if(terms.includes(singular(token.value)))matches.set(token.value,1);
   }
  }
  return matches.size?matches:null;
 }
 function buildIndex(book){
  const groups=new Map();
  for(const page of book.pages){
   if(!page.recipe)continue;
   const key=page.recipe_id||fold(cleanTitle(page.title))+'|'+page.chapter;
   let doc=groups.get(key);
   if(!doc){
    const entry=book.outline.find(item=>item.page===page.number);
    const marker=entry?.title.match(/\((V|VEGAN)\)\s*$/i)?.[1]||'';
    doc={page:page.number,title:sentenceCase(cleanTitle(page.title)),chapter:sentenceCase(page.chapter),marker,blocks:[],ingredientLines:[]};
    groups.set(key,doc);
   }
   for(const name of ['ingredients','intro','method']){
    if(name==='ingredients'){
     const lines=(page.sections[name]||[]).filter(b=>b.type==='ingredient');
     doc.ingredientLines.push(...lines.map(b=>field(b.text,name)));
     const text=lines.map(b=>b.text).join(' · ');
     if(text)doc.blocks.push(field(text,name));
     continue;
    }
    for(const block of page.sections[name]||[]){
     if(block.type==='heading'||block.type==='meta'||/^(VEGETARIAN|VEGAN)$/.test(block.text))continue;
     doc.blocks.push(field(block.text,name));
    }
   }
   for(const section of page.additionalSections||[]){
    for(const block of section.blocks||[])doc.blocks.push(field(block.text,'notes'));
   }
  }
  const documents=[...groups.values()];
  const vocabulary=new Set();
  for(const doc of documents){
   doc.titleField=field(doc.title,'title');
   doc.fields=[doc.titleField,...doc.blocks,field(doc.chapter,'chapter')];
   for(const f of doc.fields)for(const token of f.tokens)vocabulary.add(token.value);
  }
  return {documents,vocabulary:[...vocabulary]};
 }
 // Bounded Damerau–Levenshtein also accepts swapped letters ("salomn").
 function distance(a,b,limit){
  if(Math.abs(a.length-b.length)>limit)return limit+1;
  let prev=Array.from({length:b.length+1},(_,i)=>i),older;
  for(let i=1;i<=a.length;i++){
   const row=[i];let minimum=i;
   for(let j=1;j<=b.length;j++){
    row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],older[j-2]+1);
    minimum=Math.min(minimum,row[j]);
   }
   if(minimum>limit)return limit+1;
   older=prev;prev=row;
  }
  return prev[b.length];
 }
 function quality(query,word,isLast){
  if(query===word)return 1;
  if(word===query+'s'||query===word+'s')return .95;
  if(isLast&&query.length>=2&&word.startsWith(query))return .84;
  const limit=query.length>=8?2:query.length>=4?1:0;
  if(!limit)return 0;
  const singular=value=>value.length>4&&value.endsWith('s')&&!value.endsWith('ss')?value.slice(0,-1):value;
  const edits=distance(singular(query),singular(word),limit);
  return edits<=limit?(edits===1?.64:.46):0;
 }
 function rangesFor(field,matches){
  return field.tokens.filter(token=>matches.some(m=>m.has(token.value))).map(token=>[token.start,token.end]);
 }
 function excerpt(doc,matches,ingredientsOnly=false){
  let chosen,highest=0;
  for(const block of doc.blocks){
   if(ingredientsOnly&&block.name!=='ingredients')continue;
   const values=matches.map(match=>Math.max(0,...block.tokens.map(t=>match.get(t.value)||0)));
   const score=values.filter(Boolean).length*20+values.reduce((a,b)=>a+b,0)*block.weight;
   if(score>highest){chosen=block;highest=score;}
  }
  chosen=chosen||doc.blocks.find(b=>b.name==='intro')||doc.blocks[0]||doc.titleField;
  const ranges=rangesFor(chosen,matches);
  const maxLength=170;
  // Select the densest matching window, retaining enough leading context to read naturally.
  let anchor=ranges[0]?.[0]||0,best=0;
  for(const [start] of ranges){const count=ranges.filter(r=>r[0]>=start&&r[0]<start+maxLength-35).length;if(count>best){best=count;anchor=start;}}
  let start=Math.max(0,anchor-35);
  if(start>0){while(start>0&&!/\s/.test(chosen.text[start-1]))start--;}
  let end=Math.min(chosen.text.length,start+maxLength);
  if(end<chosen.text.length){while(end>anchor&&!/\s/.test(chosen.text[end]))end--;}
  return {text:chosen.text.slice(start,end).trimEnd(),ranges:ranges.filter(r=>r[0]>=start&&r[1]<=end).map(([a,b])=>[a-start,b-start]),before:start>0,after:end<chosen.text.length};
 }
 function search(index,query,limit=8){
  const parsed=parseQuery(query);
  const allTerms=words(parsed.text).map(t=>t.value);
  if(!parsed.ingredients.length&&(!allTerms.length||allTerms.join('').length<2))return {results:[],total:0};
  const significant=allTerms.filter(t=>!stopWords.has(t));
  const terms=[...new Set(significant.length?significant:allTerms)].slice(0,12);
  const matches=terms.map(term=>{
   const found=new Map();
   for(const word of index.vocabulary){const q=quality(term,word,term===allTerms.at(-1));if(q)found.set(word,q);}
   return found;
  });
  const ranked=[];
  for(const doc of index.documents){
   const filterMatches=parsed.ingredients.map(value=>matchIngredient(doc,value));
   if(filterMatches.some(match=>!match))continue;
   const best=terms.map(()=>0),titleBest=terms.map(()=>0);
   for(const f of doc.fields){
    for(const token of f.tokens)for(let i=0;i<matches.length;i++){
     const q=matches[i].get(token.value)||0;
     best[i]=Math.max(best[i],q*f.weight);
     if(f.name==='title')titleBest[i]=Math.max(titleBest[i],q);
    }
   }
   // Every meaningful word must match, so unrelated recipes cannot swamp the suggestions.
   if(best.some(v=>v===0))continue;
   let score=best.reduce((a,b)=>a+b,0);
   if(terms.length&&titleBest.every(Boolean))score+=16*titleBest.reduce((a,b)=>a+b,0)/terms.length;
   const phrase=allTerms.join(' '),title=doc.titleField.tokens.map(t=>t.value).join(' ');
   if(phrase){if(title===phrase)score+=40;else if(title.includes(phrase))score+=18;}
   for(const match of filterMatches)if(doc.titleField.tokens.some(t=>match.has(t.value)))score+=7;
   ranked.push({doc,score,highlights:[...matches,...filterMatches]});
  }
  ranked.sort((a,b)=>b.score-a.score||a.doc.title.length-b.doc.title.length||a.doc.page-b.doc.page);
  return {total:ranked.length,results:ranked.slice(0,limit).map(({doc,score,highlights})=>({page:doc.page,title:doc.title,chapter:doc.chapter,marker:doc.marker,score,titleRanges:rangesFor(doc.titleField,highlights),excerpt:excerpt(doc,highlights,parsed.ingredients.length>0)}))};
 }
 return {buildIndex,search,parseQuery,formatFilter};
})();
