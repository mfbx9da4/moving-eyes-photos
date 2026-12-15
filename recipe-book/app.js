'use strict';
let book, pagesByNumber, pageNumbers, pageTargets, recipeStyles, navigation, contentsModel, readingMemory, currentPage=0, streamBuilt=false, scrollFrame=0;
const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function veggieBadge(marker='V'){
 const description=marker.toUpperCase()==='VEGAN'?'Vegetarian (vegan)':'Vegetarian';
 return `<span class="diet-badge" role="img" aria-label="${description}" title="${description}">V</span>`;
}
function rich(block){return block.spans.map(s=>{let t=escapeHtml(s.text).replace(/\((V|VEGAN)\)/g,(_,marker)=>veggieBadge(marker));if(s.italic)t=`<em>${t}</em>`;if(s.bold)t=`<strong>${t}</strong>`;if(s.page)t=`<a href="${navigation.hashForPage(s.page)}">${t}</a>`;return t}).join('')}
function blockHtml(b){return b.type==='heading'?`<h1>${rich(b)}</h1>`:`<p class="${b.type}">${rich(b)}</p>`}
function figureHtml(im,p){
 const alt=im.alt||(p.number===1?'The Quick Roasting Tin by Rukmini Iyer — original book cover':`Original photograph or illustration from ${p.title}`);
 const caption=im.credit?`Photograph from <a href="${escapeHtml(im.credit.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(im.credit.name)}</a>`:'';
 return `<figure${im.placement==='hero'?' class="recipe-hero"':''}><img src="${escapeHtml(im.src)}" width="${im.width}" height="${im.height}" alt="${escapeHtml(alt)}" decoding="async" loading="lazy">${caption?`<figcaption>${caption}</figcaption>`:''}</figure>`;
}
function methodHtml(blocks){
 if(blocks.length&&blocks.every(b=>b.type==='step'))return `<ol class="method-steps">${blocks.map(b=>`<li>${rich(b)}</li>`).join('')}</ol>`;
 return blocks.map(blockHtml).join('');
}
function recipeExtrasHtml(page){
 return (page.additionalSections||[]).map(section=>`<section class="recipe-extra" aria-labelledby="recipe-${page.number}-${escapeHtml(section.key)}"><h2 id="recipe-${page.number}-${escapeHtml(section.key)}">${escapeHtml(section.title)}</h2>${(section.blocks||[]).map(b=>b.type==='subheading'?`<h3>${rich(b)}</h3>`:blockHtml(b)).join('')}${section.facts?`<dl class="nutrition-facts">${section.facts.map(fact=>`<div><dt>${escapeHtml(fact.label)}</dt><dd>${escapeHtml(fact.value)}</dd></div>`).join('')}</dl>`:''}</section>`).join('');
}
function pageFromLocation(){
 return navigation.pageFromHash(location.hash);
}
function releaseNoteHtml(){
 const release=book.release;
 const relative=release&&RecipeRelease.relativeTime(release.updatedAt);
 if(!relative)return '';
 const exact=new Date(release.updatedAt).toLocaleString(undefined,{dateStyle:'long',timeStyle:'short'});
 return `<p class="release-note"><span>Last updated <time data-release-time datetime="${escapeHtml(release.updatedAt)}" title="${escapeHtml(exact)}">${escapeHtml(relative)}</time></span><span class="release-note-summary">${escapeHtml(release.summary)}</span></p>`;
}
function refreshReleaseTime(){
 document.querySelectorAll('[data-release-time]').forEach(time=>{
  const relative=RecipeRelease.relativeTime(time.dateTime);
  if(relative&&time.textContent!==relative)time.textContent=relative;
 });
}
setInterval(refreshReleaseTime,60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshReleaseTime();});
function coverHtml(){
 const preface=book.preface,original=book.originalBook;
 return `<div class="cover-hero"><div class="cover-copy"><p class="cover-eyebrow">From our kitchen</p><h1>David &amp; Gaby<span>Recipe Book</span></h1><p class="cover-subtitle">A little book. A promise, too.</p></div><figure class="cover-photo"><img src="assets/image-799.jpg" width="636" height="950" alt="Roasted salmon with green vegetables, from The Quick Roasting Tin"></figure></div><p class="cover-photo-credit">Photograph from <a href="${navigation.hashForPage(24)}">${escapeHtml(original.title)}</a>.</p><section class="preface-body" aria-labelledby="preface-title"><p class="cover-eyebrow">A promise from us</p><h2 id="preface-title">${escapeHtml(preface.heading)}</h2>${preface.paragraphs.map(t=>`<p>${escapeHtml(t)}</p>`).join('')}<p class="preface-signature">${escapeHtml(preface.signature)}</p><aside class="preface-credit"><h3>Our starting point</h3><p><a href="${navigation.hashForPage(1)}">${escapeHtml(original.title)}</a> by ${escapeHtml(original.author)}.</p><p>${escapeHtml(preface.credit)} <a href="${navigation.hashForPage(306)}">Original publication credits</a>.</p></aside></section>${coverContentsHtml(contentsModel)}`;
}
function pageHtml(number){
 if(number===0)return pageShell(0,'personal-cover',coverHtml());
 const p=pagesByNumber.get(number);let content='';
 const allBlocks=Object.values(p.sections).flat();
 const imagePage=p.images.length && allBlocks.every(b=>b.text.length<150) && allBlocks.length<=2;
 const className=`book-page${imagePage?' image-page':''}${number===1?' cover-page':''}`;
 if(p.recipe){
  const intro=p.sections.intro||[];
  content=intro.map(blockHtml).join('');
  if(p.source)content+=`<p class="recipe-source">${escapeHtml(p.source.note)} · <a href="${escapeHtml(p.source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.source.name)} recipe</a></p>`;
  else content+=`<p class="recipe-source">From <a href="${navigation.hashForPage(1)}">${escapeHtml(book.originalBook.title)}</a> · ${escapeHtml(book.originalBook.author)}</p>`;
  content+=p.images.filter(im=>im.placement==='hero').map(im=>figureHtml(im,p)).join('');
  if(!intro.some(b=>b.type==='heading'))content=`<h1>${escapeHtml(p.title)}</h1>`+content;
  const ingredients=p.sections.ingredients||[],meta=ingredients.filter(b=>b.type==='meta');
  content+=`<div class="recipe-grid"><section class="ingredients" aria-label="Ingredients"><h2 class="section-label">Ingredients</h2>${meta.length?`<div class="recipe-meta">${meta.map(blockHtml).join('')}</div>`:''}${ingredients.filter(b=>b.type!=='meta').map(blockHtml).join('')}</section><section class="method" aria-label="Method"><h2 class="section-label">Method</h2>${methodHtml(p.sections.method||[])}</section></div>`;
  content+=p.images.filter(im=>im.placement!=='hero').map(im=>figureHtml(im,p)).join('');
  content+=recipeExtrasHtml(p);
 }else{
  const elements=[...allBlocks.map(b=>({top:b.top,html:blockHtml(b)})),...p.images.map(im=>({top:im.top,html:figureHtml(im,p)}))].sort((a,b)=>a.top-b.top);
  content=elements.map(e=>e.html).join('');
 }
 return pageShell(number,className.replace('book-page','').trim(),content);
}
function pageShell(number,className,content){
 const p=pagesByNumber.get(number);
 const recipeStyle=recipeStyles.get(number);
 const recipeAttributes=recipeStyle?` data-recipe="${recipeStyle.recipe}" data-recipe-tone="${recipeStyle.tone}" data-recipe-start="${recipeStyle.start}"`:'';
 const chapter=p?p.chapter:'Our recipe book';
 const label=p?p.title:'Cover & preface';
 const credit=p?(p.added?`${p.chapter.toLowerCase().replace(/^./,c=>c.toUpperCase())} · ${p.source.name}`:`${book.originalBook.title} · ${book.originalBook.author}`):'Collected by David & Gaby';
 return `<section class="reader-page" id="reader-page-${number}" data-page="${number}"${recipeAttributes}><div class="page-heading"><span class="chapter">${escapeHtml(chapter)}</span></div><article class="book-page ${className}" tabindex="-1" aria-label="${escapeHtml(label)}">${content}</article><p class="page-end">${escapeHtml(credit)}</p></section>`;
}
function normalizePage(number){
 const value=Math.max(0,Math.round(Number(number)||0));
 // Removed source pages lead to our cover, which includes the current contents.
 return pageTargets.get(value)??0;
}
function setCurrentPage(number,{announce=false,clicked=false}={}){
 currentPage=number;
 if(readingMemory.rememberPage(number,{clicked}))refreshRecentRecipes();
 const p=pagesByNumber.get(number);
 document.title=p?`${p.title} · ${book.title}`:book.title;
 if(announce)$('#announcement').textContent=p?p.title:'David & Gaby Recipe Book. Cover and preface.';
 if(!$('#desktop-nav').children.length)buildContents();else updateContents();
}
function headerOffset(){return $('.topbar').getBoundingClientRect().height+20;}
function renderPage(number,{focus=false,clicked=false}={}){
 number=normalizePage(number);
 if(!location.hash.startsWith('#search=')&&location.hash!==navigation.hashForPage(number))history.replaceState(null,'',navigation.hashForPage(number));
 const pages=$('#page');
 if(!streamBuilt){
  pages.innerHTML=pageNumbers.map(pageHtml).join('');streamBuilt=true;
 }
 const target=$('#reader-page-'+number);
 // Intrinsic dimensions reserve photo space, so links remain stable as images load.
 setCurrentPage(number,{announce:focus,clicked});
 window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-headerOffset()),behavior:'instant'});
 if(focus)target.querySelector('article').focus({preventScroll:true});
}
function go(n){
 if(!book)return;
 const value=normalizePage(n),hash=navigation.hashForPage(value);
 // Complete link navigation before a queued scroll event can update the current hash.
 if(location.hash!==hash)history.pushState(null,'',hash);
 renderPage(value,{focus:true,clicked:true});
}
function followScroll(){
 scrollFrame=0;
 if(!book||!streamBuilt||document.querySelector('dialog[open]'))return;
 const pages=$('#page').children,edge=headerOffset()+24;
 let low=0,high=pages.length-1;
 while(low<high){const mid=Math.ceil((low+high)/2);if(pages[mid].getBoundingClientRect().top<=edge)low=mid;else high=mid-1;}
 if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2)low=pages.length-1;
 const number=Number(pages[low].dataset.page);
 if(number===currentPage)return;
 setCurrentPage(number);
 // Keep the recipe and its page offset current without adding history on every scroll.
 if(!location.hash.startsWith('#search='))history.replaceState(null,'',navigation.hashForPage(number));
}
window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(followScroll);},{passive:true});
function flushReadingPosition(){if(scrollFrame)cancelAnimationFrame(scrollFrame);followScroll();}
window.addEventListener('pagehide',flushReadingPosition);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushReadingPosition();});
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#recipe_id="],a[href^="#section_id="],a[href^="#page="],a[href="#cover"]');
 if(!link||!book||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0)return;
 e.preventDefault();go(navigation.pageFromHash(link.hash));
});
$('.skip-link').addEventListener('click',e=>{e.preventDefault();$('#reader-page-'+currentPage)?.querySelector('article').focus();});
history.scrollRestoration='manual';
window.addEventListener('hashchange',()=>{if(!book)return;if(location.hash.startsWith('#search=')){openSearch(decodeURIComponent(location.hash.slice(8)));return;}renderPage(pageFromLocation(),{focus:true})});
fetch('book.json').then(r=>{if(!r.ok)throw Error('Book unavailable');return r.json()}).then(data=>{
 book=data;book.pages=RecipeReading.orderPages(book);
 const releaseNote=releaseNoteHtml();
 document.querySelectorAll('[data-release-note]').forEach(element=>element.innerHTML=releaseNote);
 navigation=RecipeNavigation.buildIndex(book.pages);
 readingMemory=RecipeMemory.create(book.pages,navigation);
 recipeStyles=RecipeReading.buildPageStyles(book.pages);
 const reader=RecipeReading.buildReaderPages(book.pages);
 pageTargets=reader.pageTargets;
 pagesByNumber=new Map(reader.pages.map(p=>[p.number,p]));
 pageNumbers=[0,...pagesByNumber.keys()];
 contentsModel=RecipeContents.buildModel(book,navigation);
 initSearch();renderPage(readingMemory.startPage(location.hash));
 if(location.hash.startsWith('#search='))openSearch(decodeURIComponent(location.hash.slice(8)));
}).catch(()=>{$('#page').innerHTML='<h1>The book could not be opened</h1><p>Please reload this page to try again.</p>'});
function navLink(item){
 return `<a href="${escapeHtml(item.href)}" data-page="${item.page}">${escapeHtml(item.label)}${item.marker?'&nbsp;'+veggieBadge(item.marker):''}</a>`;
}
function ingredientShortcutsHtml(items){
 return `<div class="ingredient-shortcuts" aria-label="Browse by ingredient">${items.map(item=>`<a href="${escapeHtml(item.href)}" data-ingredient="${escapeHtml(item.ingredient)}">${escapeHtml(item.label)}</a>`).join('')}</div>`;
}
function recentRecipesHtml(){
 const items=RecipeContents.recentItems(contentsModel,readingMemory.recentIds());
 return items.length?`<section class="recent-recipes" aria-label="Recently opened"><h3>Recently opened</h3><ul>${items.map(item=>`<li>${navLink(item)}</li>`).join('')}</ul></section>`:'';
}
function refreshRecentRecipes(){
 const html=recentRecipesHtml();
 document.querySelectorAll('[data-recent-recipes]').forEach(element=>element.innerHTML=html);
}
function sidebarContentsHtml(model){
 return `<div data-recent-recipes>${recentRecipesHtml()}</div>`+ingredientShortcutsHtml(model.shortcuts)+model.entries.map(item=>{
  if(item.kind==='chapter')return `<details data-start="${item.start}"><summary>${escapeHtml(item.label)}</summary><div class="recipes">${item.children.map(navLink).join('')}</div></details>`;
  return navLink(item);
 }).join('');
}
function coverContentsHtml(model){
 return `<section class="cover-contents" aria-labelledby="cover-contents-title"><h2 id="cover-contents-title">In this book</h2><nav id="cover-nav" data-contents="cover" aria-label="Full book contents"><div data-recent-recipes>${recentRecipesHtml()}</div>${ingredientShortcutsHtml(model.shortcuts)}${model.entries.map(item=>{
  if(item.kind==='chapter')return `<section class="cover-chapter" aria-labelledby="cover-chapter-${item.start}"><h3 id="cover-chapter-${item.start}">${escapeHtml(item.label)}</h3><div class="cover-recipes">${item.children.map(navLink).join('')}</div></section>`;
  return navLink(item);
 }).join('')}</nav></section>`;
}
function buildContents(){
 const html=sidebarContentsHtml(contentsModel);
 $('#desktop-nav').innerHTML=html;$('#mobile-nav').innerHTML=html;
 updateContents();
}
function updateContents(){
 document.querySelectorAll('nav a[data-page]').forEach(a=>{if(Number(a.dataset.page)===currentPage)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 const chapter=contentsModel.entries.find(item=>item.kind==='chapter'&&item.members.includes(currentPage));
 document.querySelectorAll('nav details[data-start]').forEach(d=>{if(Number(d.dataset.start)===chapter?.start)d.open=true});
}
const dialog=$('#contents-dialog');
$('#contents-button').addEventListener('click',()=>{dialog.showModal();document.body.style.overflow='hidden'});
function closeContents(){dialog.close();document.body.style.overflow=''}
$('#close-contents').addEventListener('click',closeContents);
dialog.addEventListener('close',()=>{document.body.style.overflow=document.querySelector('dialog[open]')?'hidden':''});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeContents()}if(e.target.closest('a'))closeContents()});

const searchDialog=$('#search-dialog'),queryInput=$('#recipe-query'),resultList=$('#search-results');
let recipeIndex,searchTimer,statusTimer,searchResults=[],activeResult=-1,ingredientFilters=[],visibleResultLimit=8;
function initSearch(){recipeIndex=RecipeSearch.buildIndex(book);$('#search-button').disabled=false;}
function highlighted(text,ranges){
 let html='',cursor=0;
 for(const [start,end] of ranges){html+=escapeHtml(text.slice(cursor,start))+'<strong>'+escapeHtml(text.slice(start,end))+'</strong>';cursor=end;}
 return html+escapeHtml(text.slice(cursor));
}
function resetSelection(){activeResult=-1;queryInput.removeAttribute('aria-activedescendant');}
function updateSearch(){
 clearTimeout(searchTimer);searchTimer=null;resetSelection();
 const raw=queryInput.value.trim(),parsed=RecipeSearch.parseQuery(raw);
 const query=[...ingredientFilters.map(RecipeSearch.formatFilter),raw].join(' ');
 const ready=ingredientFilters.length>0||parsed.ingredients.length>0||parsed.text.replace(/[^\p{L}\p{N}]/gu,'').length>=2;
 const found=ready?RecipeSearch.search(recipeIndex,query,visibleResultLimit):{results:[],total:0};
 searchResults=found.results;
 $('#clear-search').hidden=!raw&&!ingredientFilters.length;
 const pills=$('#ingredient-filters');pills.hidden=!ingredientFilters.length;
 pills.innerHTML=ingredientFilters.map((value,i)=>`<button class="ingredient-pill" data-remove-filter="${i}" aria-label="Remove ingredient ${escapeHtml(value)}"><span>ingredient:</span>${escapeHtml(value)}<span aria-hidden="true">×</span></button>`).join('');
 $('#search-hint>span').textContent=parsed.incomplete?'Type an ingredient after ingredient:':parsed.ingredients.length?'Press Enter or Space to turn the ingredient into a filter.':ingredientFilters.length?'Add words to narrow your search. Filters match together.':'Try ingredient:chicken. Enter adds a filter.';
 resultList.hidden=!searchResults.length;
 queryInput.setAttribute('aria-expanded',String(!!searchResults.length));
 resultList.innerHTML=searchResults.map((result,i)=>`<div class="search-result" id="recipe-result-${i}" role="option" aria-selected="false" data-result="${i}"><div class="result-meta"><span>${escapeHtml(result.chapter)}</span></div><div class="result-title">${highlighted(result.title,result.titleRanges)}${result.marker?' '+veggieBadge(result.marker):''}</div><p class="result-excerpt">${result.excerpt.before?'…':''}${highlighted(result.excerpt.text,result.excerpt.ranges)}${result.excerpt.after?'…':''}</p></div>`).join('');
 $('#search-feedback').hidden=!ready;
 $('#search-feedback').textContent=ready?(found.total?`${found.total} ${found.total===1?'recipe':'recipes'}${found.total>searchResults.length?' · showing the best '+searchResults.length:''}`:'No recipes found'):'';
 const empty=$('#search-empty');empty.hidden=!!searchResults.length;
 empty.querySelector('p').textContent=ready?'Nothing in the book just yet.':'What shall we cook?';
 empty.querySelector('span').textContent=ready?'Try a shorter name or a different ingredient.':'Find a favourite by name, ingredient or a few words you remember.';
 $('.search-suggestions').hidden=ready;
 $('#more-search-results').hidden=found.total<=searchResults.length;
 clearTimeout(statusTimer);statusTimer=setTimeout(()=>{$('#search-status').textContent=ready?`${found.total} matching ${found.total===1?'recipe':'recipes'}.`:'Type at least two letters to search.';},200);
 resultList.scrollTop=0;
}
function applyIngredientTokens(){
 const parsed=RecipeSearch.parseQuery(queryInput.value);
 if(!parsed.ingredients.length||parsed.incomplete)return false;
 ingredientFilters=[...new Set([...ingredientFilters,...parsed.ingredients])];
 queryInput.value=parsed.text;visibleResultLimit=8;updateSearch();return true;
}
function openSearch(preset){
 if(!recipeIndex)return;
 if(typeof preset==='string'){const parsed=RecipeSearch.parseQuery(preset);ingredientFilters=parsed.ingredients;queryInput.value=parsed.text;visibleResultLimit=8;}
 if(!searchDialog.open)searchDialog.showModal();
 document.body.style.overflow='hidden';updateSearch();queryInput.focus();queryInput.select();
}
document.addEventListener('click',e=>{
 const link=e.target.closest('nav[data-contents] [data-ingredient]');if(!link||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0)return;
 e.preventDefault();e.stopPropagation();if(dialog.open)closeContents();openSearch('ingredient:'+link.dataset.ingredient);
});
function closeSearch(){searchDialog.close();}
function selectResult(i){
 if(!searchResults.length)return;
 activeResult=(i+searchResults.length)%searchResults.length;
 resultList.querySelectorAll('[role="option"]').forEach((option,j)=>option.setAttribute('aria-selected',String(j===activeResult)));
 const option=$('#recipe-result-'+activeResult);queryInput.setAttribute('aria-activedescendant',option.id);option.scrollIntoView({block:'nearest'});
}
function openResult(i){
 const result=searchResults[i];if(!result)return;
 closeSearch();
 go(result.page);
}
$('#search-button').addEventListener('click',openSearch);
$('#close-search').addEventListener('click',closeSearch);
$('#clear-search').addEventListener('click',()=>{queryInput.value='';ingredientFilters=[];visibleResultLimit=8;updateSearch();queryInput.focus();});
queryInput.addEventListener('input',e=>{clearTimeout(searchTimer);searchTimer=null;visibleResultLimit=8;if(e.isComposing)return;if(/\s$/.test(queryInput.value)&&applyIngredientTokens())return;searchTimer=setTimeout(updateSearch,70);});
queryInput.addEventListener('compositionend',updateSearch);
queryInput.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(searchTimer)updateSearch();selectResult(e.key==='ArrowDown'?activeResult+1:activeResult<0?searchResults.length-1:activeResult-1);}
 if(e.key==='Enter'){e.preventDefault();if(RecipeSearch.parseQuery(queryInput.value).incomplete)return;if(applyIngredientTokens())return;if(searchTimer)updateSearch();openResult(activeResult<0?0:activeResult);}
 if(e.key==='Backspace'&&!queryInput.value&&ingredientFilters.length){e.preventDefault();ingredientFilters.pop();visibleResultLimit=8;updateSearch();}
});
$('#ingredient-filters').addEventListener('click',e=>{const button=e.target.closest('[data-remove-filter]');if(!button)return;ingredientFilters.splice(Number(button.dataset.removeFilter),1);visibleResultLimit=8;updateSearch();queryInput.focus();});
$('#more-search-results').addEventListener('click',()=>{const scroll=resultList.scrollTop;visibleResultLimit+=8;updateSearch();resultList.scrollTop=scroll;queryInput.focus();});
resultList.addEventListener('click',e=>{const result=e.target.closest('[data-result]');if(result)openResult(Number(result.dataset.result));});
searchDialog.addEventListener('click',e=>{
 const suggestion=e.target.closest('[data-search]');if(suggestion){queryInput.value=suggestion.dataset.search;visibleResultLimit=8;updateSearch();queryInput.focus();}
 if(e.target===searchDialog){const r=searchDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSearch();}
});
searchDialog.addEventListener('close',()=>{clearTimeout(searchTimer);clearTimeout(statusTimer);resetSelection();queryInput.setAttribute('aria-expanded','false');document.body.style.overflow='';});
document.addEventListener('keydown',e=>{
 const editing=e.target.closest('input,textarea,select,[contenteditable="true"]');
 if((e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!editing)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
  if(document.querySelector('dialog[open]'))return;
  e.preventDefault();openSearch();
 }
});
