
const links=[...document.querySelectorAll('nav a')],sections=links.map(a=>document.querySelector(a.hash));
const header=document.querySelector('header');
{
 const menu=header.querySelector('#phone-menu'),toggle=header.querySelector('#clip-toggle');
 const nav=header.querySelector('nav'),download=header.querySelector('.black');
 const phone=matchMedia('(max-width:760px)');
 function placeNavigation(){
   if(menu.open)menu.close();
   if(phone.matches)menu.querySelector('.clip-panel').append(nav,download);
   else toggle.before(nav,download);
 }
 toggle.onclick=()=>{menu.showModal();menu.scrollTop=0;toggle.setAttribute('aria-expanded','true')};
 menu.onclose=()=>toggle.setAttribute('aria-expanded',String(menu.open));
 menu.onclick=e=>{if(e.target===menu||e.target.closest('button,a'))menu.close()};
 for(const type of ['touchstart','touchmove','touchend'])menu.addEventListener(type,e=>e.stopPropagation());
 phone.addEventListener('change',placeNavigation);
 placeNavigation();
}

const bubbles=links.map(link=>{
 const clip=document.createElement('video');
 clip.className='tab-bubble';
 clip.muted=true;
 clip.playsInline=true;
 clip.preload='none';
 clip.setAttribute('aria-hidden','true');
 link.append(clip);
 return clip;
});
// Downsample thin, transparent strokes in stages before compositing at screen size.
const demoFrame=document.querySelector('.feature-stage .demo');
const tabSurface=document.createElement('canvas');
// The 1280px tab clip has a 466px outline height and a 22px stroke.
// Match the feature bubble body (4.425% of the demo) and its stroke.
function thinTabOutline(ctx,width,height,displayWidth){
 const stroke=Math.max(.85,demoFrame.clientWidth*.00164);
 const inset=Math.max(0,(22/1280-stroke/displayWidth)*width/2);
 if(!inset)return;
 if(tabSurface.width!==width || tabSurface.height!==height){
   tabSurface.width=width;
   tabSurface.height=height;
 }
 const flat=tabSurface.getContext('2d');
 flat.fillStyle='white';
 flat.fillRect(0,0,width,height);
 flat.drawImage(ctx.canvas,0,0);
 // White is neutral under multiply. Intersect shifted outlines before downsampling.
 ctx.drawImage(tabSurface,0,0);
 ctx.globalCompositeOperation='lighten';
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4;
   ctx.drawImage(tabSurface,inset*Math.cos(angle),inset*Math.sin(angle));
 }
}
new ResizeObserver(()=>{
 header.style.setProperty('--tab-width',demoFrame.clientWidth*.04425*1280/466+'px');
}).observe(demoFrame);
function smoothBubble(video){
 const canvas=document.createElement('canvas');
 canvas.className=video.className;
 canvas.setAttribute('aria-hidden','true');
 const layers=[];
 function paint(){
   if(video.readyState<2 || !video.videoWidth || !video.clientWidth)return;
   const target=video.clientWidth*devicePixelRatio;
   let source=video,width=video.videoWidth,height=video.videoHeight,level=0;
   do{
     if(width>=2*target){
       width=Math.round(width/2);
       height=Math.round(height/2);
     }
     const final=width<2*target;
     const layer=final?canvas:(layers[level]??=document.createElement('canvas'));
     if(layer.width!==width || layer.height!==height){
       layer.width=width;
       layer.height=height;
     }
     const ctx=layer.getContext('2d');
     if(!ctx)return;
     ctx.globalCompositeOperation='copy';
     ctx.imageSmoothingQuality='high';
     ctx.drawImage(source,0,0,width,height);
     if(level===0 && video.classList.contains('tab-bubble')){
       thinTabOutline(ctx,width,height,video.clientWidth);
     }
     source=layer;
     level++;
   }while(source!==canvas);
   if(!canvas.isConnected){
     video.after(canvas);
     video.classList.add('sampled-bubble');
   }
 }
 let frame;
 function animate(){
   paint();
   if(video.paused || video.ended)return;
   frame=video.requestVideoFrameCallback?video.requestVideoFrameCallback(animate):requestAnimationFrame(animate);
 }
 video.addEventListener('playing',()=>{
   if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frame);
   else cancelAnimationFrame(frame);
   animate();
 });
 video.addEventListener('seeking',()=>{
   if(canvas.isConnected)canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
 });
 video.addEventListener('seeked',paint);
 video.addEventListener('ended',paint);
 const resize=new ResizeObserver(()=>{if(canvas.isConnected)paint()});
 resize.observe(video);
 if(video.classList.contains('tab-bubble'))resize.observe(demoFrame);
}
document.querySelectorAll('video.tab-bubble,.scene-bubble video').forEach(smoothBubble);
let selectedTab=-1, clickedTab=null;
function selectTab(index,restart=false){
 if(index===selectedTab && !restart)return;
 if(selectedTab>=0){
   bubbles[selectedTab].pause();
   links[selectedTab].classList.remove('active');
   links[selectedTab].removeAttribute('aria-current');
 }
 selectedTab=index;
 if(index<0)return;
 const clip=bubbles[index],link=links[index];
 if(!clip.hasAttribute('src'))clip.src='/assets/redesign/顶部tab气泡.webm?v=fcdce59746f6';
 clip.currentTime=0;
 link.classList.remove('bubble-fallback');
 link.classList.add('active');
 link.setAttribute('aria-current','location');
 clip.play().catch(error=>{
   if(index===selectedTab && error.name!=='AbortError')link.classList.add('bubble-fallback');
 });
}
function finishTabScroll(){
 if(clickedTab===null)return;
 clickedTab=null;
 update();
}
function update(){
 const bottom=header.getBoundingClientRect().bottom;
 const tops=sections.map(section=>section.getBoundingClientRect().top);
 for(const [name,index] of [['white',0],['yellow',1]]){
   // Flatten both layers together as the section passes under the fixed header.
   const edge=tops[index]<=1?0:Math.min(bottom,tops[index]);
   const progress=edge/Math.max(1,bottom);
   const eased=progress*progress*(3-2*progress);
   const radius=(index===0?5:100/19.2)*eased+'vw';
   sections[index].style.setProperty('--corner',radius);
   header.style.setProperty('--'+name+'-radius',radius);
   header.style.setProperty('--'+name+'-edge',edge+'px');
 }
 const active=tops.map(top=>top<=bottom).lastIndexOf(true);
 if(clickedTab===active)clickedTab=null;
 if(clickedTab===null)selectTab(active);
}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update);update();
// Reuse the paired artwork, cropping each button inside its own mobile link.
document.querySelectorAll('.stores').forEach(group=>{
 const art=group.querySelector('svg'), {width,height}=art.viewBox.baseVal;
 const buttonWidth=width*.45;
 group.querySelectorAll('a').forEach((link,i)=>{
  const button=art.cloneNode(true);
  button.setAttribute('aria-hidden','true');
  button.setAttribute('viewBox',[i*(width-buttonWidth),0,buttonWidth,height].join(' '));
  link.append(button);
 });
});
for(const store of ['.app-store' ,'.android-store']){
 const href=document.querySelector('#home '+store).href;
 document.querySelectorAll('.stores '+store).forEach(link=>{link.href=href});
}
const dialog=document.querySelector('dialog');document.querySelectorAll('[data-msg]').forEach(b=>b.onclick=()=>{dialog.querySelector('p').textContent=b.dataset.msg;dialog.showModal()});dialog.querySelector('button').onclick=()=>dialog.close();
document.addEventListener('dragstart',event=>{
 if(event.target.closest('img,svg,video,canvas,a'))event.preventDefault();
});
const blogRail=document.querySelector('#blog .rail');
const blogs=[...blogRail.children];const reader=document.querySelector('.blog-dialog');
for(const card of blogs){
 card.querySelector('.blog-open').setAttribute('aria-label','阅读：'+card.querySelector('h3').textContent);
}
function readBlogs(cards){
 const body=reader.querySelector('div');
 body.replaceChildren();
 for(const card of cards){
   const item=document.createElement('article');
   for(const part of card.querySelectorAll('.cover,h3,p'))item.append(part.cloneNode(true));
   body.append(item);
 }
 reader.showModal();
 reader.scrollTop=0;
}
blogRail.addEventListener('click',event=>{const button=event.target.closest('.blog-open');if(button)readBlogs([button.closest('article')])});document.querySelector('.blog-more').onclick=()=>readBlogs(blogs);reader.querySelector('button').onclick=()=>reader.close();
document.querySelector('header').addEventListener('click',event=>{
 const tab=event.target.closest('a[href^="#"]');
 if(!tab||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const target=document.querySelector(tab.hash);if(!target)return;
 event.preventDefault();
 if(target===featureTrack){sceneIndex=0;updateScene()}
 honorsArrivalPending=false;holdingHonorsWheel=false;honorsRestUntil=0;landing=null;
 clickedTab=links.indexOf(tab);
 selectTab(clickedTab,true);
 update();
 if(location.hash!==tab.hash)history.pushState(null,'',tab.hash);
 target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
});

for(const type of ['wheel','touchstart','keydown','pointerdown']){
 addEventListener(type,finishTabScroll,{passive:true});
}

function loopCards(viewport, items, startingOffset){
 const strip=document.createElement('div');
 strip.className='loop-strip';
 strip.append(...items);
 viewport.replaceChildren(strip);
 for(const item of [...items,...items]){
   const copy=item.cloneNode(true);
   copy.dataset.loopCopy='';
   copy.setAttribute('aria-hidden','true');
   copy.querySelectorAll('button,a').forEach(control=>control.tabIndex=-1);
   strip.append(copy);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let motion,visible=false;
 function playback(){
   if(!motion)return;
   if(visible&&!document.hidden&&!viewport.contains(document.activeElement)&&!reader.open)motion.play();
   else motion.pause();
 }
 function layout(){
   const progress=motion?.effect.getComputedTiming().progress||0;
   motion?.cancel();
   motion=null;
   const period=items.at(-1).getBoundingClientRect().left-items[0].getBoundingClientRect().left+
     items.at(-1).getBoundingClientRect().width+parseFloat(getComputedStyle(strip).columnGap);
   const start=startingOffset(items);
   if(reduced.matches){viewport.scrollLeft=start;return}
   viewport.scrollLeft=0;
   const duration=period/32*1000;
   motion=strip.animate([{transform:'translateX('+(-start)+'px)'},{transform:'translateX('+(-start-period)+'px)'}],
     {duration,iterations:Infinity,easing:'linear'});
   motion.currentTime=progress*duration;
   playback();
 }
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;playback()}).observe(viewport);
 new ResizeObserver(layout).observe(viewport);
 reduced.addEventListener('change',layout);
 viewport.addEventListener('focusin',playback);
 viewport.addEventListener('focusout',()=>requestAnimationFrame(playback));
 document.addEventListener('visibilitychange',playback);
 reader.addEventListener('close',playback);
 new MutationObserver(playback).observe(reader,{attributes:true,attributeFilter:['open']});
 layout();
}
const reviews=document.querySelector('.reviews');

// The original composition shows the pen-pal story at both ends of four unique stories.


let activeCard=null;
function restoreCard(card){
 if(card!==activeCard)return;
 activeCard=null;
 card.classList.remove('show-motion');
 const clip=card.querySelector('video');
 clip.pause();
 clip.currentTime=0;
}
document.querySelectorAll('.animal-card').forEach(card=>{
 const clip=card.querySelector('video');
 card.addEventListener('pointerenter',event=>{
   if(event.pointerType==='touch' || card===activeCard)return;
   if(activeCard)restoreCard(activeCard);
   activeCard=card;
   clip.play().catch(error=>{
     if(error.name!=='AbortError')restoreCard(card);
   });
 });
 card.addEventListener('pointerleave',()=>restoreCard(card));
 card.addEventListener('pointercancel',()=>restoreCard(card));
 clip.addEventListener('playing',()=>{
   if(activeCard===card)card.classList.add('show-motion');
 });
 clip.addEventListener('error',()=>restoreCard(card));
});
const directPhone=new URLSearchParams(location.search).get('phone-preview')==='1';
const phoneQuery=matchMedia('(max-width:760px) and (any-pointer:coarse)');
function phonePaging(){return phoneQuery.matches || (directPhone && innerWidth<=760)}
function setPhoneLayout(){
 document.documentElement.classList.toggle('phone-paging',phonePaging());
}
setPhoneLayout();
if(directPhone){
 const exit=document.createElement('button');
 exit.className='phone-exit';exit.textContent='退出全屏';
 exit.onclick=()=>{if(history.length>1)history.back();else location.replace('/page/tinytype-zoo-mobile-qiantao1/')};
 document.body.append(exit);
}
function showPhoneArt(video){
 let img=video.nextElementSibling;
 if(!img?.classList.contains('phone-art')){
   img=new Image();
   img.className='phone-art';img.alt=video.getAttribute('aria-label') || '';
   img.style.cssText=video.style.cssText;
   img.style.removeProperty('display');
   if(video===document.querySelector('#scene0 video')){
     const slide=video.closest('.slide');
     img.addEventListener('load',()=>markPaperReady('image-ready'));
     img.addEventListener('error',()=>{
       slide.classList.remove('image-ready');
       if(img.dataset.retried)return;
       img.dataset.retried='1';
       setTimeout(()=>{img.src=video.dataset.phoneArt+'?retry=1'},600);
     });
   }
   video.after(img);
 }
 if(video!==paperClip || !img.hasAttribute('src') || (img.complete && !img.naturalWidth))img.src=video.dataset.phoneArt;
}
const endClip=document.querySelector('#download video');
// Let the first feature load before the illustrations several screens below it.
const chapterArtObserver=new IntersectionObserver(entries=>{
 for(const entry of entries){
   if(!entry.isIntersecting)continue;
   entry.target.querySelectorAll('image[data-art-src]').forEach(image=>{
     image.setAttribute('href',image.dataset.artSrc);
     delete image.dataset.artSrc;
   });
   chapterArtObserver.unobserve(entry.target);
 }
},{rootMargin:'100% 0px'});
for(const chapter of document.querySelectorAll('#honors,#about'))chapterArtObserver.observe(chapter);
const paperClip=document.querySelector('#scene0 video');
const paperScene=paperClip.closest('.slide');
let paperTimer;
function waitForPaperPlayback(){
 clearTimeout(paperTimer);
 paperTimer=setTimeout(()=>{
   if(playingScene===0 && !phonePaging() && !paperClip.ended &&
      (!paperScene.classList.contains('video-ready') || paperClip.readyState<3)){
     paperScene.classList.remove('video-ready');
     showPhoneArt(paperClip);
   }
 },900);
}
for(const event of ['waiting','stalled'])paperClip.addEventListener(event,waitForPaperPlayback);
paperClip.addEventListener('error',()=>{if(paperScene.classList.contains('is-current'))showPhoneArt(paperClip)});

function markPaperReady(state){
 paperScene.classList.add(state);
 if(playingScene===0)warmNextScene(0);
}
paperClip.addEventListener('playing',()=>{
 if(paperClip.requestVideoFrameCallback){
   paperClip.requestVideoFrameCallback(()=>{if(paperClip.readyState>=2)markPaperReady('video-ready')});
 }else if(paperClip.readyState>=2)markPaperReady('video-ready');
});
for(const event of ['emptied','error'])paperClip.addEventListener(event,()=>paperScene.classList.remove('video-ready'));
let paperWarmed=false;
function warmPaper(){
 if(paperWarmed)return;
 paperWarmed=true;
 updatePhoneArt();
}
let footerNear=false,footerWarmed=false;
function updatePhoneArt(){
 if(paperWarmed){
   if(phonePaging()){
     showPhoneArt(paperClip);
     if(paperClip.hasAttribute('src')){paperClip.removeAttribute('src');paperClip.load()}
   }else if(!paperClip.hasAttribute('src')){
     paperClip.preload='auto';
     paperClip.src=paperClip.dataset.desktopSrc;
   }
 }
 if(!footerWarmed && !footerNear)return;
 if(phonePaging()){
   endClip.pause();
   if(!endClip.nextElementSibling?.classList.contains('phone-art'))showPhoneArt(endClip);
 }else{
   if(!endClip.hasAttribute('src')){
     endClip.preload='auto';
     endClip.src=endClip.dataset.desktopSrc;
   }
   if(footerNear)endClip.play().catch(()=>{});
   else endClip.pause();
 }
}
new IntersectionObserver((entries,observer)=>{
 if(!entries[0].isIntersecting)return;
 footerWarmed=true;
 updatePhoneArt();
 observer.disconnect();
},{rootMargin:'1600px 0px'}).observe(endClip.parentElement);
new IntersectionObserver(entries=>{
 footerNear=entries[0].isIntersecting;
 updatePhoneArt();
},{rootMargin:'400px 0px'}).observe(endClip.parentElement);
const heroArt=document.querySelector('.hero-art');
if(heroArt.complete)warmPaper();
else heroArt.addEventListener('load',warmPaper,{once:true});
for(const event of ['wheel','touchstart','scroll']){
 window.addEventListener(event,warmPaper,{once:true,passive:true});
}
// Bound the head start even if the illustration stalls or fails.
setTimeout(warmPaper,220);
const diaryDetail=document.querySelector('.lock-diary .lock-detail');
function revealDiaryDetail(){
 diaryDetail.decode().then(()=>diaryDetail.parentElement.classList.add('is-decoded')).catch(()=>{});
}
diaryDetail.addEventListener('load',revealDiaryDetail);
diaryDetail.addEventListener('error',()=>{
 setTimeout(()=>{diaryDetail.src=diaryDetail.src.split('?')[0]+'?retry=1'},600);
},{once:true});
if(diaryDetail.complete && diaryDetail.naturalWidth)revealDiaryDetail();
const featureStage=document.querySelector('.feature-stage');
const scenes=[...featureStage.children];
const sceneVideos=scenes.map(scene=>Array.from(scene.querySelectorAll('video')));
let playingScene=-1;
const progress = document.createElement('aside');
progress.className = 'feature-progress';
progress.setAttribute('role', 'img');
for(const scene of scenes)progress.append(document.createElement('span'));
const mobileProgress = matchMedia('(max-width:760px)');
featureStage.append(progress);
const referenceDemo=scenes[0].querySelector('.demo');
function positionProgress(){
 if(!mobileProgress.matches)return;
 const bottom=referenceDemo.getBoundingClientRect().bottom-featureStage.getBoundingClientRect().top;
 progress.style.setProperty('--demo-bottom',bottom+'px');
}
const progressLayout=new ResizeObserver(positionProgress);
progressLayout.observe(featureStage);
progressLayout.observe(referenceDemo);
progressLayout.observe(scenes[0].querySelector('.feature-heading'));
mobileProgress.addEventListener('change',positionProgress);
positionProgress();
// The active page drives a damped spring along the column, in units of one dot.
const progressMotion = matchMedia('(prefers-reduced-motion:no-preference)');
let dotPosition = 0;
let dotVelocity = 0;
let dotFrame = 0;

function animateProgress(next, previous, visible){
 const interrupted = Boolean(dotFrame);
 cancelAnimationFrame(dotFrame);
 function settle(){
   dotFrame = 0;
   dotPosition = next;
   dotVelocity = 0;
   progress.style.setProperty('--dot-position',next);
 }
 if(!visible || !progressMotion.matches || previous < 0){
   settle();
   return;
 }
 if(!interrupted)dotPosition = previous;
 let lastTime = performance.now();
 function render(time){
   const dt = Math.max(0, (time - lastTime) / 1000);
   lastTime = time;
   const rate = 17;
   const offset = dotPosition - next;
   const impulse = dotVelocity + rate * offset;
   const decay = Math.exp(-rate * dt);
   dotPosition = next + (offset + impulse * dt) * decay;
   dotVelocity = (dotVelocity - rate * impulse * dt) * decay;
   if(!progressMotion.matches || (Math.abs(dotPosition - next) < .001 && Math.abs(dotVelocity) < .02)){
     settle();
     return;
   }
   progress.style.setProperty('--dot-position',dotPosition);
   dotFrame = requestAnimationFrame(render);
 }
 render(lastTime);
}

let activeScene=-1;
const warmedPhoneArt=new Set();
function prepareScenePictures(index){
 scenes[index]?.querySelectorAll('img[data-still-src]').forEach(img=>{
   img.src=img.dataset.stillSrc;
   delete img.dataset.stillSrc;
 });
}
function warmNextScene(index){
 prepareScenePictures(index+1);
 const upcoming=sceneVideos[index+1] || [];
 for(const video of upcoming){
   if(phonePaging() && video.dataset.phoneArt){
     const src=video.dataset.phoneArt;
     if(warmedPhoneArt.has(src))continue;
     warmedPhoneArt.add(src);
     const link=document.createElement('link');
     link.rel='preload';link.as='image';link.href=src;
     document.head.append(link);
   }else if(video.preload!=='auto'){
     video.preload='auto';
     if(!video.currentSrc || video.readyState===0)video.load();
   }
 }
}
function syncSceneVideos(index){
 if(index===playingScene)return;
 if(playingScene>=0)sceneVideos[playingScene].forEach(video=>video.pause());
 playingScene=index;
 if(index<0)return;
 if(index===0)warmPaper();
 prepareScenePictures(index);
 if(index===0 && !phonePaging())waitForPaperPlayback();
 sceneVideos[index].forEach(video=>{
   if(phonePaging() && video.dataset.phoneArt){video.pause();showPhoneArt(video);return}
   video.currentTime=0;
   video.play().then(()=>video.closest('.scene-bubble')?.classList.remove('media-error')).catch(error=>{
     if(error.name==='AbortError')return;
     if(video===paperClip && playingScene===0)showPhoneArt(paperClip);
     video.closest('.scene-bubble')?.classList.add('media-error');
     console.warn('功能演示播放失败',error);
   });
 });
 if(index!==0 || paperScene.matches('.video-ready,.image-ready'))warmNextScene(index);
}
const featureTrack=featureStage.parentElement;
const phoneStageStops=document.createElement('div');
phoneStageStops.className='phone-stage-stops';
phoneStageStops.setAttribute('aria-hidden','true');
for(const scene of scenes)phoneStageStops.append(document.createElement('div'));
featureTrack.append(phoneStageStops);
let sceneIndex=0;
let previousFeatureTop=null;
function updateScene(){
 const top=featureTrack.getBoundingClientRect().top;
 // A return from the section below starts a fresh visit.
 if(phonePaging()){
   const step=featureStage.getBoundingClientRect().height || innerHeight;
   sceneIndex=Math.max(0,Math.min(scenes.length-1,Math.round(-top/step)));
 }else if((Math.abs(top)>=featureStage.offsetHeight ||
    (top<0 && previousFeatureTop!==null && top>previousFeatureTop && previousFeatureTop < -1)))sceneIndex=0;
 previousFeatureTop=top;
 const next=sceneIndex;
 const bounds=featureStage.getBoundingClientRect();
 const visible=bounds.top<innerHeight/2 && bounds.bottom>innerHeight/2;
 const paperEntering=next===0 && bounds.top<innerHeight*.84 && bounds.bottom>innerHeight*.5;
 const mediaIndex=visible||paperEntering?next:-1;
 syncSceneVideos(mediaIndex);
 if(next===activeScene)return;
 scenes.forEach((scene,i)=>{
   scene.classList.toggle('is-before',i<next);
   scene.classList.toggle('is-current',i===next);
   scene.inert=i!==next;
   scene.setAttribute('aria-hidden',String(i!==next));
 });
 progress.setAttribute('aria-label', '产品功能，第 ' + (next + 1) + ' 页，共 ' + scenes.length + ' 页');
 animateProgress(next, activeScene, visible);
 activeScene=next;
 featureStage.classList.add('ready');
}
// Scene changes belong to deliberate gestures on the aligned feature viewport.
function canResumeFeatures(direction,top){
 return direction>0 && top < -1 && sceneIndex<scenes.length-1 &&
   featureTrack.getBoundingClientRect().bottom>header.getBoundingClientRect().bottom;
}
function featureStep(direction,distance){
 const top=featureTrack.getBoundingClientRect().top;
 if(canResumeFeatures(direction,top)){
   // During a partial return, page one is already visible. Pin the stage
   // and spend this gesture on the next feature, not the document below.
   sceneIndex++;
   scrollTo({top:scrollY+top,behavior:'instant'});
 }else if(Math.abs(top)>1){
   if(Math.sign(top)!==direction || distance<Math.abs(top))return false;
   sceneIndex=0;
   scrollTo({top:scrollY+top,behavior:'instant'});
 }else{
   const next=sceneIndex+direction;
   if(next<0 || next>=scenes.length)return false;
   sceneIndex=next;
 }
 updateScene();
 return true;
}

// Snap at the two boundaries of the feature stage.
const homeSection=document.getElementById('home');
const honorsSection=document.getElementById('about');
let landing=null;
const blogSection = document.getElementById('blog');
let nativeBlogReturn = false;
let holdingHonorsWheel = false;
let honorsArrivalPending = false;
const honorsPauseMs = 400;
let honorsRestUntil = 0;
function returnToHonors(){
 honorsArrivalPending=true;
 holdingHonorsWheel=true;
 landOn(honorsSection);
}
function updateHonorsArrival(){
 if(honorsArrivalPending && Math.abs(honorsSection.getBoundingClientRect().top)<=1){
   honorsArrivalPending=false;
   honorsRestUntil=performance.now()+honorsPauseMs;
 }
}
addEventListener('pointerdown', () => { nativeBlogReturn = false }, {passive:true});
addEventListener('keydown', () => { nativeBlogReturn = false });

function returningToHonors(direction, reach = 0){
 return false; // No intermediate chapters are published.

 if(direction >= 0)return false;
 const blog = blogSection.getBoundingClientRect();
 return honorsSection.getBoundingClientRect().top < -1 &&
        blog.top >= -Math.max(2, reach);
}

function featureLanding(direction,top){
 const homeEnd=Math.max(0,homeSection.offsetHeight-innerHeight);
 if(top>1 && scrollY>=homeEnd-1)return direction>0?featureTrack:homeSection;
 if(Math.abs(top)<=1 && direction<0 && sceneIndex===0)return homeSection;
 const honorsTop=honorsSection.getBoundingClientRect().top;
 if(direction<0 && top < -1 && honorsTop>=-1)return featureTrack;
 if(direction>0 && top<=1 && honorsTop>1 && sceneIndex===scenes.length-1)return honorsSection;
 return null;
}
function landOn(target){
 nativeBlogReturn=false;
 if(target!==honorsSection){sceneIndex=0;honorsArrivalPending=false;honorsRestUntil=0}
 landing=target;
 const y=target===homeSection?Math.max(0,homeSection.offsetHeight-innerHeight):
   scrollY+target.getBoundingClientRect().top;
 scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function landingInProgress(){
 if(!landing)return false;
 const distance=landing===homeSection?scrollY-Math.max(0,homeSection.offsetHeight-innerHeight):
   landing.getBoundingClientRect().top;
 if(Math.abs(distance)<=1)landing=null;
 return !!landing;
}
let settleTimer,lastScrollY=scrollY;
addEventListener('scroll',()=>{
 if(phonePaging())return;
 const direction=Math.sign(scrollY-lastScrollY);
 updateHonorsArrival();
 // Catch native scrolling that crosses the stop between input samples.
 const honorsY=scrollY+honorsSection.getBoundingClientRect().top;
 if((nativeBlogReturn || (strokeDirection<0 && performance.now()-lastWheelTime<500)) && direction<0 && lastScrollY>honorsY+1 && scrollY<=honorsY+1 && !landing){
   clearTimeout(settleTimer);
   lastScrollY=scrollY;
   returnToHonors();
   updateHonorsArrival();
   return;
 }
 // A touch flick can cross the blog boundary after the finger has lifted.
 if(nativeBlogReturn && direction<0 && blogSection.getBoundingClientRect().top>=-1){
   nativeBlogReturn=false;
   touchUsed=true;
   clearTimeout(settleTimer);
   lastScrollY=scrollY;
   returnToHonors();
   return;
 }
 lastScrollY=scrollY;
 clearTimeout(settleTimer);
 settleTimer=setTimeout(()=>{
   landing=null;
   const top=featureTrack.getBoundingClientRect().top;
   const moved=scrollY-Math.max(0,homeSection.offsetHeight-innerHeight);
   if(fingerDown)return;
   const honorsTop=honorsSection.getBoundingClientRect().top;
   if(top < -1 && honorsTop>1)landOn(direction<0?featureTrack:honorsSection);
   else if(top>1 && moved>1)landOn(moved>=top?featureTrack:homeSection);
 },200);
},{passive:true});

// Trackpads can start a new stroke while the previous momentum events are still arriving.
let wheelUsed=false, wheelDistance=0;
let lastWheelTime=-Infinity,strokeStart=0,strokeDirection=0;
let peakDelta=0,quietSamples=0,pushStart=0,reverseDistance=0;
addEventListener('wheel',event=>{
 if(phonePaging())return;
 if(event.ctrlKey || event.shiftKey || !event.deltaY ||
    Math.abs(event.deltaX)>Math.abs(event.deltaY) || document.querySelector('dialog[open]'))return;
 const unit=event.deltaMode===1?16:event.deltaMode===2?innerHeight:1;
 const delta=event.deltaY*unit;
 const size=Math.abs(delta),direction=Math.sign(delta);
 const gap=event.timeStamp-lastWheelTime;
 lastWheelTime=event.timeStamp;
 const sameDirection=direction===strokeDirection;
 reverseDistance=sameDirection?0:reverseDistance+size;

 // A large flick can have several peaks during deceleration. Require a
 // near-rest tail followed by two accelerating samples to rearm without a gap.
 const elapsed=event.timeStamp-strokeStart;
 const settled=elapsed>=(peakDelta>=60?320:140);
 const freshPush=sameDirection && settled && pushStart>0 &&
   size>=Math.max(8,pushStart*1.3);
 if(holdingHonorsWheel && direction<0 && (honorsArrivalPending || performance.now()<honorsRestUntil || gap<360 || event.momentum===true)){
   if(event.cancelable)event.preventDefault();
   return;
 }
 holdingHonorsWheel=false;
 const newStroke=gap>=200 || reverseDistance>=8 || freshPush;
 if(newStroke && event.momentum!==true){
   wheelUsed=false;
   wheelDistance=gap<200 && !sameDirection?direction*(reverseDistance-size):0;
   strokeStart=event.timeStamp;
   strokeDirection=direction;
   peakDelta=quietSamples=pushStart=reverseDistance=0;
 }
 peakDelta=Math.max(peakDelta,size);
 pushStart=quietSamples>=3 && size>4?size:0;
 quietSamples=size<=4?quietSamples+1:0;
 if(wheelUsed || landingInProgress()){
   wheelUsed=true;
   if(event.cancelable)event.preventDefault();
   return;
 }
 if(!event.cancelable)return;
 const rect=featureTrack.getBoundingClientRect();
 const pinned=Math.abs(rect.top)<=1 || canResumeFeatures(Math.sign(delta),rect.top);
 const blogReturn=returningToHonors(direction,size);
 const target=blogReturn?honorsSection:featureLanding(direction,rect.top);
 if(!pinned && !target)wheelDistance=0;
 if(wheelDistance*delta<0)wheelDistance=0;
 wheelDistance+=delta;
 if(target && (target===featureTrack || scrollY>1)){
   event.preventDefault();
   if(Math.abs(wheelDistance)>=8){wheelUsed=true;if(blogReturn)returnToHonors();else landOn(target)}
   return;
 }
 if(pinned && Math.abs(wheelDistance)<8){
   event.preventDefault();return;
 }
 if(featureStep(Math.sign(delta),Math.abs(delta))){
   event.preventDefault();wheelUsed=true;
 }
},{passive:false,capture:true});

// Native scrolling stays available even when a phone cancels a touch sequence.
const phoneStops=[homeSection,...phoneStageStops.children,honorsSection];
let swipeOrigin=null,pendingStop=null,stopTimer;
function clearPhoneStop(){
 clearTimeout(stopTimer);
 pendingStop=null;
 swipeOrigin=null;
}
function settlePhoneSwipe(){
 if(!pendingStop)return;
 clearTimeout(stopTimer);
 stopTimer=setTimeout(()=>{
   const target=pendingStop;
   clearPhoneStop();
   if(phonePaging() && Math.abs(target.getBoundingClientRect().top)>1)
     scrollTo({top:scrollY+target.getBoundingClientRect().top,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
 },160);
}
addEventListener('touchstart',event=>{
 clearPhoneStop();
 if(!phonePaging() || event.touches.length!==1 || document.querySelector('dialog[open]'))return;
 const index=phoneStops.findIndex(el=>Math.abs(el.getBoundingClientRect().top)<=3);
 if(index<0 || (phoneStops[index]===honorsSection && performance.now()<honorsRestUntil))return;
 const t=event.touches[0];
 swipeOrigin={index,x:t.clientX,y:t.clientY};
},{passive:true});
addEventListener('touchend',event=>{
 const origin=swipeOrigin;
 swipeOrigin=null;
 if(!origin || event.touches.length || !event.changedTouches.length)return;
 const t=event.changedTouches[0],dy=origin.y-t.clientY;
 if(Math.abs(dy)<22 || Math.abs(dy)<=Math.abs(origin.x-t.clientX))return;
 if(dy>0 && phoneStops[origin.index].offsetHeight>innerHeight+3)return;
 pendingStop=phoneStops[origin.index+Math.sign(dy)];
 settlePhoneSwipe();
},{passive:true});
addEventListener('touchcancel',clearPhoneStop,{passive:true});
let previousPhoneY=scrollY;
addEventListener('scroll',()=>{
 const previous=previousPhoneY;
 previousPhoneY=scrollY;
 if(!phonePaging())return;
 const top=scrollY+honorsSection.getBoundingClientRect().top;
 if(previous>top+1 && Math.abs(scrollY-top)<=1)honorsRestUntil=performance.now()+honorsPauseMs;
 if(scrollY<top-1 && previous>=top-1 && performance.now()<honorsRestUntil){
   clearPhoneStop();
   scrollTo({top,behavior:'instant'});
   return;
 }
 settlePhoneSwipe();
},{passive:true});
let touchStart=null,touchUsed=false;
let fingerDown=false,touchDuringHonorsPause=false;
addEventListener('touchend',event=>{fingerDown=event.touches.length>0},{passive:true});
addEventListener('touchcancel',()=>{nativeBlogReturn=false;fingerDown=false},{passive:true});
addEventListener('touchstart',event=>{
 nativeBlogReturn=false;
 fingerDown=true;
 touchDuringHonorsPause=honorsArrivalPending || performance.now()<honorsRestUntil;
 touchStart=(featureStage.contains(event.target) || homeSection.contains(event.target) || honorsSection.contains(event.target) || blogSection.contains(event.target) || event.target.closest('#faq,#about')) && event.touches.length===1?event.touches[0]:null;
 touchUsed=false;
},{passive:true});
addEventListener('touchmove',event=>{
 if(phonePaging())return;
 if(!touchStart || event.touches.length!==1 || document.querySelector('dialog[open]'))return;
 if(touchUsed){if(event.cancelable)event.preventDefault();return}
 const delta=touchStart.clientY-event.touches[0].clientY;
 if(!delta || Math.abs(delta)<Math.abs(touchStart.clientX-event.touches[0].clientX))return;
 if(delta<0 && touchDuringHonorsPause){if(event.cancelable)event.preventDefault();return}
 const top=featureTrack.getBoundingClientRect().top;
 const chapter=touchStart.target.closest?.('main > .chapter');
 if(chapter && matchMedia('(max-width:760px) and (any-pointer:coarse)').matches){
   const bounds=chapter.getBoundingClientRect();
   const atEdge=delta>0 ? bounds.bottom<=innerHeight+2 : bounds.top>=-2;
   const adjacent=delta>0 ? chapter.nextElementSibling : chapter.previousElementSibling;
   if(atEdge && adjacent && event.cancelable){
     event.preventDefault();
     if(Math.abs(delta)>=28){
       touchUsed=true;
       if(adjacent===honorsSection && delta<0)returnToHonors();
       else landOn(adjacent);
     }
     return;
   }
 }
 if(blogSection.contains(touchStart.target)){
   nativeBlogReturn=delta<0;
   if(event.cancelable && returningToHonors(Math.sign(delta),Math.abs(delta))){
     event.preventDefault();
     if(Math.abs(delta)>=28){
       nativeBlogReturn=false;
       touchUsed=true;
       returnToHonors();
     }
   }
   return;
 }
 if(!event.cancelable)return;
 const target=returningToHonors(Math.sign(delta))?honorsSection:featureLanding(Math.sign(delta),top);
 if(target && (target===featureTrack || scrollY>1)){
   event.preventDefault();
   if(Math.abs(delta)>=28){touchUsed=true;if(target===honorsSection && delta<0)returnToHonors();else landOn(target)}
   return;
 }
 if(honorsSection.contains(event.target) && honorsSection.getBoundingClientRect().top < -1)return;
 if(Math.abs(top)>1){
   // A partly visible stage can be entered even when native touch scrolling
   // stopped a little above or below the section boundary.
   if(!canResumeFeatures(Math.sign(delta),top) &&
      (Math.sign(top)!==Math.sign(delta) || Math.abs(top)>featureStage.offsetHeight/2))return;
   event.preventDefault();
   if(Math.abs(delta)>=28)touchUsed=featureStep(Math.sign(delta),Math.abs(top)+1);
   return;
 }
 if((activeScene===0 && delta<0)||(activeScene===scenes.length-1 && delta>0))return;
 event.preventDefault();
 if(Math.abs(delta)>=28)touchUsed=featureStep(Math.sign(delta),Math.abs(delta));
},{passive:false});
addEventListener('keydown',event=>{
 if(phonePaging())return;
 if(event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
    event.target.closest?.('input,textarea,select,button,a,[contenteditable]') ||
    document.querySelector('dialog[open]'))return;
 const direction=({ArrowDown:1,PageDown:1,ArrowUp:-1,PageUp:-1})[event.key];
 const top=featureTrack.getBoundingClientRect().top;
 const target=direction && (returningToHonors(direction)?honorsSection:featureLanding(direction,top));
 if(target && (target===featureTrack || scrollY>1)){
   event.preventDefault();
   if(!event.repeat && !landingInProgress())landOn(target);
   return;
 }
 if(direction && (Math.abs(top)<=1 || canResumeFeatures(direction,top)) && featureStep(direction,0))event.preventDefault();
});
function followSceneLink(){
 const i=scenes.findIndex(scene=>'#'+scene.id===location.hash);
 if(i<0)return;
 (phonePaging()?phoneStageStops.children[i]:featureTrack).scrollIntoView({behavior:'instant'});
 previousFeatureTop=null;
 sceneIndex=i;
 updateScene();
}
phoneQuery.addEventListener('change',()=>{
 setPhoneLayout();updatePhoneArt();playingScene=-1;activeScene=-1;updateScene();
});
addEventListener('scroll',updateScene,{passive:true});
new ResizeObserver(updateScene).observe(featureStage);
addEventListener('hashchange',followSceneLink);
addEventListener('load',followSceneLink);
updateScene();
