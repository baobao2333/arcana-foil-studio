const {cards,assets}=JSON.parse(document.getElementById("archive").textContent);
document.getElementById("archive").remove();
const el=id=>document.getElementById(id);
const sections={m:"大阿尔卡那",w:"权杖",c:"圣杯",s:"宝剑",p:"星币"};
let view=el("view"),renderer,active=-1,requested=1,loading=false,images=new Map(),finish=finishIndex.classic;
let x=0,y=0,goalX=0,goalY=0,raf=0,last=0,spin=false,phase=0,pointer=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const particles=particleRenderer(el("particles"));
let inView=true;
const updateFlare=()=>{
  el("flare-color").disabled=el("flare").value==="off";
  particles.configure(el("flare").value,el("flare-color").value,cards[active]);
};
function canvasFallback(){
  const next=view.cloneNode(false);view.replaceWith(next);view=next;
  renderer=flatRenderer(view);
  view.dataset.renderer=renderer.mode;
  if(active>=0)renderer.setCard(cards[active].layers,images);
  resize();render();
}
try{renderer=gpuRenderer(view)}catch(error){console.warn(error)}
if(!renderer)canvasFallback();
else view.addEventListener("webglcontextlost",event=>{event.preventDefault();canvasFallback()},{once:true});
function resize(){
  const b=view.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2,690/Math.max(1,b.width));
  const width=Math.max(1,Math.round(b.width*ratio)),height=Math.max(1,Math.round(b.height*ratio));
  if(view.width!==width||view.height!==height){view.width=width;view.height=height;particles.resize(width,height);render()}
}
new ResizeObserver(resize).observe(document.querySelector(".stage"));
function render(){if(renderer && active>=0){renderer.draw(x,y,finish);particles.pose(x,y)}}
function setSpin(value){spin=value;el("spin").setAttribute("aria-pressed",String(value));if(value)tickSoon()}
function tickSoon(){if(!raf&&!document.hidden&&inView)raf=requestAnimationFrame(tick)}
function tick(now){
  raf=0;const dt=Math.min(50,now-(last||now-16));last=now;
  if(spin){phase+=dt*.00058;goalX=Math.sin(phase)*.78;goalY=Math.sin(phase*1.37)*.38}
  const f=reduced.matches?1:1-Math.exp(-dt/57);
  x+=(goalX-x)*f;y+=(goalY-y)*f;
  const moving=Math.abs(x-goalX)+Math.abs(y-goalY)>.001;
  if(!moving){x=goalX;y=goalY}
  render();if(spin||moving)tickSoon();else last=0;
}
function resetPose(){setSpin(false);goalX=goalY=0;tickSoon()}
const clamp=n=>Math.max(-1,Math.min(1,n));
const stage=document.querySelector(".stage");
stage.addEventListener("pointerdown",e=>{
  if(e.target!==view||pointer||e.button!==0)return;
  view.classList.add("pointer-focus");
  setSpin(false);pointer={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:goalX,y:goalY};
  stage.setPointerCapture(e.pointerId);view.focus({preventScroll:true});
});
stage.addEventListener("pointermove",e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  const box=view.getBoundingClientRect();
  goalX=clamp(pointer.x+2.5*(e.clientX-pointer.sx)/box.width);
  goalY=clamp(pointer.y+2.7*(e.clientY-pointer.sy)/box.height);tickSoon();
});
for(const event of ["pointerup","pointercancel","lostpointercapture"])stage.addEventListener(event,e=>{
  if(pointer?.id===e.pointerId)pointer=null;
});
stage.addEventListener("keydown",e=>{
  view.classList.remove("pointer-focus");
  const delta={ArrowLeft:[-.22,0],ArrowRight:[.22,0],ArrowUp:[0,-.22],ArrowDown:[0,.22]}[e.key];
  if(!delta)return;e.preventDefault();setSpin(false);goalX=clamp(goalX+delta[0]);goalY=clamp(goalY+delta[1]);tickSoon();
});
stage.addEventListener("focusout",()=>view.classList.remove("pointer-focus"));
function syncVisibility(){
  particles.setVisible(inView);
  if(document.hidden||!inView){cancelAnimationFrame(raf);raf=0;last=0}else if(spin||x!==goalX||y!==goalY)tickSoon();
}
document.addEventListener("visibilitychange",syncVisibility);
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;syncVisibility()}).observe(stage);
reduced.addEventListener("change",()=>{if(reduced.matches)setSpin(false);particles.refresh()});
el("spin").onclick=()=>setSpin(!spin);el("reset").onclick=resetPose;
for(const [code,name] of Object.entries(sections))el("section").add(new Option(name,code));
function updateLabels(index){
  const c=cards[index],section=el("section"),pick=el("pick");
  if(pick.dataset.section!==c.section){
    section.value=c.section;pick.replaceChildren();pick.dataset.section=c.section;
    cards.forEach((option,i)=>{if(option.section===c.section)pick.add(new Option(option.cn,String(i)))});
  }
  pick.value=String(index);el("title").textContent=c.cn;el("english").textContent=c.en;
  el("meta").textContent=sections[c.section]+" / "+c.mark+" · 正位";
  el("counter").textContent=String(index+1).padStart(2,"0")+" / 78";
  view.setAttribute("aria-label",c.cn+"，拖动或使用方向键旋转");
}
async function changeCard(index){
  requested=(index+cards.length)%cards.length;updateLabels(requested);
  if(loading)return;
  loading=true;
  try{
    while(active!==requested){
      const next=requested,card=cards[next];
      el("status").textContent="正在展卡…";
      const ids=new Set(["inner-wall","outer-wall",...card.layers.flatMap(l=>l.mask?[l.asset,l.mask]:[l.asset])]);
      const decoded=new Map(await Promise.all([...ids].map(async id=>{
        if(images.has(id))return [id,images.get(id)];
        const img=new Image();img.src="data:image/webp;base64,"+assets[id];await img.decode();return [id,img];
      })));
      if(requested!==next)continue;
      renderer.setCard(card.layers,decoded);images=decoded;active=next;
      view.dataset.card=card.id;view.dataset.renderer=renderer.mode;updateFlare();render();
    }
    el("status").textContent="";
  }catch(error){console.error(error);el("status").textContent="读取牌面失败，请重新选择卡牌。"}
  finally{loading=false}
}
el("section").onchange=e=>changeCard(cards.findIndex(c=>c.section===e.target.value));
el("pick").onchange=e=>changeCard(Number(e.target.value));
el("prev").onclick=()=>changeCard(requested-1);el("next").onclick=()=>changeCard(requested+1);
const picker=el("finish-choice");
for(const group of new Set(finishes.map(f=>f.group))){
  const options=document.createElement("optgroup");options.label=group;
  for(const f of finishes.filter(f=>f.group===group))options.append(new Option(f.name,f.id));
  picker.append(options);
}
function applyFinish(id){
  finish=finishIndex[id];picker.value=id;el("finish-note").textContent=finishes[finish].description;render();
}
function stepFinish(delta){
  const options=picker.options;
  applyFinish(options[(picker.selectedIndex+delta+options.length)%options.length].value);
}
picker.onchange=()=>applyFinish(picker.value);
el("finish-prev").onclick=()=>stepFinish(-1);el("finish-next").onclick=()=>stepFinish(1);
for(const [id,name] of flares)el("flare").add(new Option(name,id));
for(const [id,[name]] of Object.entries(flareColors))el("flare-color").add(new Option(name,id));
el("flare").onchange=el("flare-color").onchange=updateFlare;
applyFinish("classic");updateFlare();
resize();changeCard(1);
