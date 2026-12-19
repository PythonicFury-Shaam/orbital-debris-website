import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const sourceFrameStart = 1;
const frameCount = 196;
const initialFrameIndex = 19;
const frames = [];
let loaded = 0;
const sequenceCanvas = $('sequence');
const sequenceCtx = sequenceCanvas.getContext('2d');
let currentFrame = initialFrameIndex;
let renderedFrame = initialFrameIndex;
const decodedFrames = new Set();
const captions = [
  [0,'01 / A DELICATE BALANCE'],[28,'02 / THE ORBITAL NETWORK'],[59,'03 / A CROWDED FRONTIER'],[90,'04 / COMPLEXITY INCREASES'],[122,'05 / A SHARED ENVIRONMENT'],[161,'06 / THE VIEW FROM ABOVE'],[195,'07 / ORBITAL, OPEN']
];
function fitSequence(){
  const dpr=Math.min(devicePixelRatio||1,2), w=sequenceCanvas.parentElement.clientWidth,h=sequenceCanvas.parentElement.clientHeight;
  sequenceCanvas.width=Math.round(w*dpr);sequenceCanvas.height=Math.round(h*dpr);
  drawFrame(renderedFrame);
}
function drawFrame(index){
  const targetFrame=Math.max(initialFrameIndex,Math.min(frameCount-1,index));
  const lowerFrame=Math.floor(targetFrame);
  const upperFrame=Math.min(frameCount-1,lowerFrame+1);
  const blend=targetFrame-lowerFrame;
  const lowerImage=frames[lowerFrame];
  const upperImage=frames[upperFrame];
  renderedFrame=targetFrame;
  if(!lowerImage?.complete||!lowerImage.naturalWidth||!decodedFrames.has(lowerFrame))return;
  currentFrame=lowerFrame;
  const cw=sequenceCanvas.width,ch=sequenceCanvas.height,cropTop=Math.round(lowerImage.height*.1),cropHeight=lowerImage.height-cropTop*2,scale=Math.max(cw/lowerImage.width,ch/cropHeight),w=lowerImage.width*scale,h=cropHeight*scale;
  sequenceCtx.clearRect(0,0,cw,ch);
  sequenceCtx.imageSmoothingEnabled=true;
  sequenceCtx.imageSmoothingQuality='high';
  sequenceCtx.globalAlpha=1;
  sequenceCtx.drawImage(lowerImage,0,cropTop,lowerImage.width,cropHeight,(cw-w)/2,(ch-h)/2,w,h);
  if(blend>0&&upperImage?.complete&&upperImage.naturalWidth&&decodedFrames.has(upperFrame)){
    sequenceCtx.globalAlpha=blend;
    sequenceCtx.drawImage(upperImage,0,cropTop,upperImage.width,cropHeight,(cw-w)/2,(ch-h)/2,w,h);
  }
  sequenceCtx.globalAlpha=1;
  $('frameNo').textContent=String(lowerFrame+1).padStart(2,'0');
  $('storyCaption').textContent=[...captions].reverse().find(x=>targetFrame>=x[0])?.[1]||captions[0][1];
}
const storyBeats=[...document.querySelectorAll('.story-beat')];
const journeyLinks=[...document.querySelectorAll('.journey-link')];
function updateJourney(progress){
  let activeBeat=0;
  storyBeats.forEach((beat,index)=>{if(progress>=Number(beat.dataset.beat))activeBeat=index});
  storyBeats.forEach((beat,index)=>{const active=index===activeBeat;beat.classList.toggle('is-active',active);beat.setAttribute('aria-hidden',String(!active));beat.inert=!active});
  journeyLinks.forEach((link,index)=>{const visible=progress>=Number(link.dataset.reveal);const active=index===activeBeat;link.classList.toggle('is-visible',visible);link.classList.toggle('is-active',active);link.setAttribute('aria-hidden',String(!visible));link.tabIndex=visible?0:-1;link.inert=!visible;if(active)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current')});
  const showScrollCue=progress<.005;
  const scrollCue=$('scrollCue');
  scrollCue.classList.toggle('is-hidden',!showScrollCue);scrollCue.setAttribute('aria-hidden',String(!showScrollCue));scrollCue.tabIndex=showScrollCue?0:-1;scrollCue.inert=!showScrollCue;
  $('scrollProgress').style.width=(progress*100)+'%';
}
const failedFrames=[];
const frameLoads=[];
for(let i=0;i<frameCount;i++){
  const sourceFrame=sourceFrameStart+i;
  const im=new Image();
  im.decoding='async';
  im.loading='eager';
  frames[i]=im;
  frameLoads.push(new Promise(resolve=>{
    const updateProgress=()=>{$('loadbar').style.width=(loaded/frameCount*50)+'%'};
    im.onload=()=>{loaded++;updateProgress();resolve()};
    im.onerror=()=>{loaded++;failedFrames.push(sourceFrame);updateProgress();resolve()};
  }));
  im.src=`assets/frames/scroll-frame-${String(i+1).padStart(3,'0')}.jpg`;
}
await Promise.all(frameLoads);
if(failedFrames.length){
  const failedList=failedFrames.map(frame=>String(frame).padStart(3,'0')).join(', ');
  $('loadingMessage').textContent=`ANIMATION FAILED TO LOAD FRAME ${String(failedFrames[0]).padStart(3,'0')}`;
  throw new Error(`Unable to load homepage animation frames: ${failedList}`);
}
$('loadingMessage').textContent='PREPARING ANIMATION FRAMES';
const decodeBatchSize=8;
for(let start=0;start<frameCount;start+=decodeBatchSize){
  const end=Math.min(start+decodeBatchSize,frameCount);
  try{
    await Promise.all(frames.slice(start,end).map(async(image,offset)=>{
      await image.decode();
      decodedFrames.add(start+offset);
    }));
  }catch(error){
    $('loadingMessage').textContent='ANIMATION FRAME PREPARATION FAILED';
    throw error;
  }
  $('loadbar').style.width=`${50+(end/frameCount)*50}%`;
}
fitSequence();addEventListener('resize',fitSequence);new ResizeObserver(fitSequence).observe(sequenceCanvas.parentElement);
window.scrollTo(0,0);drawFrame(initialFrameIndex);updateJourney(0);
if(window.gsap&&window.ScrollTrigger){gsap.registerPlugin(ScrollTrigger);gsap.to({frame:initialFrameIndex},{frame:frameCount-1,ease:'none',onUpdate:function(){const frame=this.targets()[0].frame;drawFrame(frame);updateJourney((frame-initialFrameIndex)/(frameCount-1-initialFrameIndex))},scrollTrigger:{trigger:'.story',start:'top top',end:'+=300%',pin:true,scrub:0.6,anticipatePin:1}})}else{const scrollTail=document.querySelector('.story-scroll-tail');scrollTail.style.display='block';scrollTail.style.height='300vh';const updateFallback=()=>{const p=Math.min(1,Math.max(0,(scrollY-$('.story').offsetTop)/(innerHeight*3)));drawFrame(initialFrameIndex+p*(frameCount-1-initialFrameIndex));updateJourney(p)};addEventListener('scroll',updateFallback);addEventListener('resize',updateFallback);updateFallback()}
document.querySelectorAll('[data-chapter-target]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();const dialog=$(link.dataset.chapterTarget);if(!dialog)return;const openDialog=link.closest('dialog');if(openDialog)openDialog.close();dialog.showModal();document.querySelector('.topbar nav').classList.remove('open');$('menuBtn').setAttribute('aria-expanded','false');requestAnimationFrame(resizeSim)}));
document.querySelectorAll('.dialog-close').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
document.querySelectorAll('.chapter-dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()}));
document.querySelectorAll('a[href="#home"]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();const openDialog=link.closest('dialog');if(openDialog)openDialog.close();history.replaceState(null,'','#home');requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'smooth'}))}));
$('menuBtn').addEventListener('click',()=>{const nav=document.querySelector('.topbar nav');const open=nav.classList.toggle('open');$('menuBtn').setAttribute('aria-expanded',String(open))});
document.querySelectorAll('.topbar nav a').forEach(a=>a.addEventListener('click',()=>document.querySelector('.topbar nav').classList.remove('open')));
document.querySelector('[data-scroll-start]').addEventListener('click',event=>{event.preventDefault();window.scrollBy({top:innerHeight*.18,behavior:'smooth'})});

// Interactive illustrative 3D orbital environment
const canvas=$('simCanvas');
const simWrap=canvas.parentElement;
const initialWidth=simWrap.clientWidth||1,initialHeight=simWrap.clientHeight||1;
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(initialWidth,initialHeight,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x030811);
const camera=new THREE.PerspectiveCamera(43,initialWidth/initialHeight,.1,100);camera.position.set(0,2.2,8.5);
scene.add(new THREE.AmbientLight(0x8ca9c8,1.1));const sun=new THREE.DirectionalLight(0xffffff,2.7);sun.position.set(-4,3,5);scene.add(sun);
const root=new THREE.Group();scene.add(root);
const earthGeo=new THREE.SphereGeometry(1.72,72,72);
const earthMat=new THREE.MeshPhongMaterial({color:0x245b83,shininess:18,specular:0x345d79});
const earth=new THREE.Mesh(earthGeo,earthMat);root.add(earth);
// Procedural ocean/continent texture: stylised scientific globe, not geographic data.
const texCanvas=document.createElement('canvas');texCanvas.width=1024;texCanvas.height=512;const ctx=texCanvas.getContext('2d');
const grad=ctx.createLinearGradient(0,0,0,512);grad.addColorStop(0,'#163d5b');grad.addColorStop(.5,'#28658a');grad.addColorStop(1,'#102d49');ctx.fillStyle=grad;ctx.fillRect(0,0,1024,512);
ctx.fillStyle='#78927e';ctx.globalAlpha=.82;
const land=[[[110,100],[170,58],[250,78],[280,135],[235,178],[195,235],[140,204],[105,150]],[[270,250],[330,280],[348,360],[315,450],[275,390],[260,315]],[[450,100],[510,68],[565,88],[610,130],[590,178],[540,165],[510,220],[470,185]],[[570,235],[630,218],[675,260],[660,330],[615,390],[580,330]],[[700,95],[780,65],[870,110],[850,165],[780,180],[730,145]],[[820,280],[890,260],[940,305],[915,365],[850,350]]];
land.forEach(poly=>{ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill()});ctx.globalAlpha=1;
const earthTex=new THREE.CanvasTexture(texCanvas);earthTex.colorSpace=THREE.SRGBColorSpace;earth.material.map=earthTex;earth.material.color.set(0xffffff);
const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.79,64,64),new THREE.MeshBasicMaterial({color:0x5abce5,transparent:true,opacity:.13,side:THREE.BackSide}));root.add(atmosphere);
// star field
const starPos=[];for(let i=0;i<1400;i++){const v=new THREE.Vector3((Math.random()-.5)*35,(Math.random()-.5)*22,(Math.random()-.5)*35);if(v.length()<5)v.multiplyScalar(2);starPos.push(v.x,v.y,v.z)}const starsGeo=new THREE.BufferGeometry();starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPos,3));scene.add(new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0x9eb9d1,size:.025,transparent:true,opacity:.7})));
const orbitGroup=new THREE.Group();root.add(orbitGroup);const activeGroup=new THREE.Group(),deadGroup=new THREE.Group(),debrisGroup=new THREE.Group();root.add(activeGroup,deadGroup,debrisGroup);
function orbitLine(radius,tilt,color,opacity=.42){const pts=[];for(let i=0;i<=220;i++){const a=i/220*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*radius,Math.sin(a)*radius*.28,Math.sin(a)*radius*.96))}const geo=new THREE.BufferGeometry().setFromPoints(pts);const line=new THREE.LineLoop(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity}));line.rotation.set(tilt*.7,tilt,tilt*.35);orbitGroup.add(line);return line}
[2.2,2.65,3.05,3.45].forEach((r,i)=>orbitLine(r,.15+i*.24,i%2?0xd99b60:0x4bbdd0,.32));
function makeSatellite(color=0x7dd8e7,scale=1){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(.12,.17,.22),new THREE.MeshStandardMaterial({color:0xb5c4ce,metalness:.65,roughness:.38}));g.add(body);const panelMat=new THREE.MeshStandardMaterial({color,metalness:.35,roughness:.45,emissive:color,emissiveIntensity:.08});[-1,1].forEach(s=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.42,.025,.2),panelMat);p.position.x=s*.29;g.add(p)});const antenna=new THREE.Mesh(new THREE.ConeGeometry(.035,.16,8),new THREE.MeshStandardMaterial({color:0xd9e0e7,metalness:.5}));antenna.position.y=.15;g.add(antenna);g.scale.setScalar(scale);return g}
const objects=[];
function addOrbiter(type,index,radius,phase,tilt){const isActive=type==='active';const g=isActive?makeSatellite():new THREE.Mesh(new THREE.BoxGeometry(.15,.1,.18),new THREE.MeshStandardMaterial({color:0xc28a55,metalness:.6,roughness:.6}));g.userData={type,index,radius,phase,tilt,speed:(isActive?1:0.72)*(index%2?1:-1)*(.12+Math.random()*.07)};g.rotation.set(tilt,phase,0);(isActive?activeGroup:deadGroup).add(g);objects.push(g);return g}
for(let i=0;i<9;i++)addOrbiter('active',i,2.25+(i%3)*.48,i/9*Math.PI*2,.18+(i%4)*.22);
for(let i=0;i<7;i++)addOrbiter('defunct',i,2.55+(i%4)*.28,i/7*Math.PI*2,.35+(i%3)*.3);
let debris=[];function addDebris(n){for(let i=0;i<n;i++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(.018+Math.random()*.018,0),new THREE.MeshStandardMaterial({color:i%3?0xa9b7c5:0xd49b67,metalness:.7,roughness:.55}));m.userData={a:Math.random()*Math.PI*2,r:2.15+Math.random()*1.4,y:(Math.random()-.5)*.8,speed:(Math.random()-.5)*.18,tilt:(Math.random()-.5)*.9};debrisGroup.add(m);debris.push(m)}}
addDebris(260);
let density=55,paused=false,collisionActive=false,collisionTimer=0;const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let drag=false,lastX=0,lastY=0,rotX=0,rotY=0,selected=null;
function updateDebris(){debris.forEach((m,i)=>m.visible=i<Math.round(density*3.2))}
function setVisible(){activeGroup.visible=$('showActive').checked;deadGroup.visible=$('showDefunct').checked;debrisGroup.visible=$('showDebris').checked;orbitGroup.visible=$('showOrbits').checked}
['showActive','showDefunct','showDebris','showOrbits'].forEach(id=>$(id).addEventListener('change',setVisible));$('density').addEventListener('input',e=>{density=+e.target.value;$('densityValue').textContent=density+'%';updateDebris()});
function resetScene(){density=55;$('density').value=55;$('densityValue').textContent='55%';$('showActive').checked=$('showDefunct').checked=$('showDebris').checked=$('showOrbits').checked=true;setVisible();collisionActive=false;collisionTimer=0;debris.forEach(m=>m.userData.extra=false);updateDebris();$('simStatus').textContent='● SIMULATION RUNNING';$('objectCard').classList.remove('show');paused=false;$('pauseBtn').innerHTML='Ⅱ &nbsp; PAUSE'}
$('pauseBtn').addEventListener('click',()=>{paused=!paused;$('pauseBtn').innerHTML=paused?'▶ &nbsp; RESUME':'Ⅱ &nbsp; PAUSE';$('simStatus').textContent=paused?'Ⅱ SIMULATION PAUSED':'● SIMULATION RUNNING'});$('resetBtn').addEventListener('click',resetScene);
$('collisionBtn').addEventListener('click',()=>{collisionActive=true;collisionTimer=0;$('simStatus').textContent='● HYPOTHETICAL COLLISION';density=Math.min(100,density+22);$('density').value=density;$('densityValue').textContent=density+'%';updateDebris();debris.forEach((m,i)=>{if(i<70){m.userData.extra=true;m.userData.a=Math.random()*Math.PI*2;m.userData.r=2.2+Math.random()*1.45}})});
$('closeCard').addEventListener('click',()=>$('objectCard').classList.remove('show'));
function resizeSim(){const w=simWrap.clientWidth,h=simWrap.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}new ResizeObserver(resizeSim).observe(simWrap);resizeSim();
canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(drag){rotY+=(e.clientX-lastX)*.006;rotX+=(e.clientY-lastY)*.004;lastX=e.clientX;lastY=e.clientY}});canvas.addEventListener('pointerup',()=>drag=false);canvas.addEventListener('pointercancel',()=>drag=false);canvas.addEventListener('wheel',e=>{camera.position.z=THREE.MathUtils.clamp(camera.position.z+e.deltaY*.004,5,13)},{passive:true});
canvas.addEventListener('click',e=>{const rect=canvas.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects([...activeGroup.children,...deadGroup.children],true);if(hits.length){let obj=hits[0].object;while(obj.parent&&obj.parent!==activeGroup&&obj.parent!==deadGroup)obj=obj.parent;const d=obj.userData;if(d.type){$('objectName').textContent=(d.type==='active'?'ACTIVE-SAT-':'INACTIVE-')+String(d.index+1).padStart(2,'0');$('objectDesc').textContent=d.type==='active'?'Illustrative operational satellite following a modelled orbital path.':'Illustrative defunct spacecraft represented in the orbital environment.';$('objectCard').classList.add('show')}}});
const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);if(!paused){earth.rotation.y+=dt*.035;activeGroup.children.forEach(g=>moveOrbiter(g,dt));deadGroup.children.forEach(g=>moveOrbiter(g,dt));debris.forEach(m=>{m.userData.a+=dt*(m.userData.speed+(m.userData.extra?.5:0));const d=m.userData,r=d.r;m.position.set(Math.cos(d.a)*r,Math.sin(d.a*1.7)*d.y,Math.sin(d.a)*r);m.rotation.x+=dt*.4;m.rotation.y+=dt*.3});if(collisionActive){collisionTimer+=dt;if(collisionTimer>8){collisionActive=false;$('simStatus').textContent='● SIMULATION RUNNING'}}}root.rotation.y=rotY;root.rotation.x=rotX;renderer.render(scene,camera)}
function moveOrbiter(g,dt){const d=g.userData;d.phase+=dt*d.speed;g.position.set(Math.cos(d.phase)*d.radius,Math.sin(d.phase*1.8)*d.tilt,Math.sin(d.phase)*d.radius);g.rotation.y=d.phase+1}
updateDebris();setVisible();animate();
window.scrollTo(0,0);
if(window.ScrollTrigger)ScrollTrigger.refresh();
document.documentElement.style.scrollBehavior='';
setTimeout(()=>$('loading').classList.add('done'),350);
