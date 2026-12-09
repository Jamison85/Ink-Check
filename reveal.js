/* Chaos Reveal. Original and mockup stay in memory until closed; no network uploads. */
(function(){
'use strict';
const dialog=$('chaosReveal'), launch=$('openReveal'), surface=$('revealSurface'), canvas=$('revealCanvas'), ctx=canvas.getContext('2d'), range=$('revealRange'), divider=$('revealDivider'), reaction=$('revealReaction'), notice=$('revealStatus');
let original=null,after=null,rafID=0,generation=0,dragID=null,playing=false;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function compare(value){
  if(!original||!after)return;
  const p=Math.max(0,Math.min(100,Number(value)||0));
  const x=Math.round(canvas.width*p/100);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(after,0,0);
  if(x>0)ctx.drawImage(original,0,0,x,canvas.height,0,0,x,canvas.height);
  range.value=String(p);divider.style.left=p+'%';
  range.setAttribute('aria-valuetext',Math.round(p)+' percent original, '+Math.round(100-p)+' percent mockup');
}
function stopReveal(){generation++;cancelAnimationFrame(rafID);playing=false;dialog.classList.remove('is-playing');}
function finish(){reaction.textContent='Well, shit. That’s a keeper.';}
function play(){
  if(!original||!after)return;
  stopReveal();const current=generation;
  reaction.textContent='Alright, show me what you’ve got.';
  if(reduced()){compare(50);finish();return;}
  compare(100);void surface.offsetWidth;dialog.classList.add('is-playing');playing=true;
  let start;
  function tick(t){
    if(current!==generation||!dialog.open)return;
    if(start===undefined)start=t;
    const elapsed=t-start;
    const k=Math.min(1,elapsed/1450);
    const ease=k*k*(3-2*k);
    compare(100*(1-ease));
    if(elapsed<1450){rafID=requestAnimationFrame(tick);return;}
    // Hold the finished composition briefly, then settle into comparison.
    if(elapsed<1800){compare(0);rafID=requestAnimationFrame(tick);return;}
    const r=Math.min(1,(elapsed-1800)/300);
    compare(50*r*r*(3-2*r));
    if(r<1){rafID=requestAnimationFrame(tick);return;}
    stopReveal();finish();
  }
  rafID=requestAnimationFrame(tick);
}
launch.addEventListener('click',()=>{
  if(!hasFrame())return status('Import a base photo or start the camera first.');
  if(!layer&&!strokes.length)return status('Add a design or sketch before unleashing the art.');
  try{
    // Freeze live input once, so before and after are exactly the same camera frame.
    if(stream){paint(false);freezeFrame();}
    paint(false);
    original=makeCanvas(cv.width,cv.height);
    const source=original.getContext('2d');
    source.fillStyle='#151416';source.fillRect(0,0,cv.width,cv.height);
    if(!sourceFrame(source,cv.width,cv.height))throw Error('No source photo available.');
    after=makeCanvas(cv.width,cv.height);after.getContext('2d').drawImage(cv,0,0);
    canvas.width=cv.width;canvas.height=cv.height;
    surface.style.setProperty('--reveal-ratio',String(cv.width/cv.height));
    paint();notice.textContent='';dialog.showModal();dialog.scrollTop=0;play();
  }catch(e){original=after=null;status('Reveal unavailable: '+e.message);}
});
$('closeReveal').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{stopReveal();original=after=null;canvas.width=canvas.height=1;dragID=null;launch.focus({preventScroll:true});});
$('replayReveal').addEventListener('click',play);
range.addEventListener('input',()=>{stopReveal();compare(range.value);finish();});
function position(e){const rect=surface.getBoundingClientRect();compare(100*(e.clientX-rect.left)/rect.width);}
surface.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;stopReveal();dragID=e.pointerId;surface.setPointerCapture(e.pointerId);position(e);finish();});
surface.addEventListener('pointermove',e=>{if(e.pointerId===dragID)position(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{if(e.pointerId===dragID)dragID=null;});
function drawContain(g,img,x,y,w,h){
  const r=Math.min(w/img.width,h/img.height);const dw=img.width*r,dh=img.height*r;
  g.fillStyle='#09070d';g.fillRect(x,y,w,h);g.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
}
function line(g,x1,y1,x2,y2){g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();}
function geometry(g,x,y,r){
  g.save();g.translate(x,y);g.strokeStyle='#c89452';g.lineWidth=1.25;
  for(let i=0;i<6;i++){const a=i*Math.PI/3;g.beginPath();g.arc(r/2*Math.cos(a),r/2*Math.sin(a),r/2,0,Math.PI*2);g.stroke();}
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();g.restore();
}
function signatureCard(){
  const W=1800,pad=68,gap=28,header=220,footer=148,cellW=(W-pad*2-gap)/2;
  const cellH=Math.max(440,Math.min(1120,Math.round(cellW*original.height/original.width)));
  const H=header+cellH+footer;
  const card=makeCanvas(W,H),g=card.getContext('2d');
  g.fillStyle='#0d0911';g.fillRect(0,0,W,H);
  for(const [x,y,color] of [[0,0,'#0b6879'],[W,0,'#6b1649'],[W,H,'#7b2d28']]){
    const grad=g.createRadialGradient(x,y,0,x,y,W*.66);grad.addColorStop(0,color);grad.addColorStop(1,'#0d091100');g.fillStyle=grad;g.fillRect(0,0,W,H);
  }
  g.strokeStyle='#a87a43';g.lineWidth=2;g.strokeRect(18,18,W-36,H-36);
  g.strokeStyle='#e8bd7d';g.lineWidth=1;g.strokeRect(27,27,W-54,H-54);
  g.globalAlpha=.24;geometry(g,150,110,76);geometry(g,W-150,110,76);g.globalAlpha=1;
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#d7ac72';g.font='600 23px system-ui';g.fillText('T H E   C H A O S   R E V E A L',W/2,53);
  g.fillStyle='#ffe0a6';g.font='bold 76px Georgia';g.fillText('SINISTER STROKES',W/2,111);
  g.fillStyle='#edc48d';g.font='600 23px system-ui';g.fillText('B Y   C O D Y   K E L L Y',W/2,163);
  g.strokeStyle='#b68a51';line(g,pad,183,W-pad,183);
  const labels=['ORIGINAL PHOTO','DIGITAL DESIGN MOCKUP'];
  [original,after].forEach((im,i)=>{
    const x=pad+i*(cellW+gap);
    g.textAlign='left';g.font='600 22px system-ui';g.fillStyle=i?'#a6f0dd':'#f2d5b1';g.fillText(labels[i],x,204);
    g.fillStyle='#ac8150';g.fillRect(x-3,header-3,cellW+6,cellH+6);
    drawContain(g,im,x,header,cellW,cellH);
    g.strokeStyle='#ffe1a4';g.lineWidth=1;g.strokeRect(x,header,cellW,cellH);
  });
  g.strokeStyle='#b78a54';line(g,pad,H-footer+22,W-pad,H-footer+22);
  g.textAlign='center';g.fillStyle='#f1cb8c';g.font='italic 600 44px Georgia';g.fillText('From chaos comes art.',W/2,H-85);
  g.fillStyle='#d4c1ac';g.font='22px system-ui';g.fillText('DIGITAL DESIGN PREVIEW  ·  NOT A HEALED RESULT',W/2,H-42);
  return card;
}
$('exportReveal').addEventListener('click',()=>{
  if(!original||!after)return;
  if(!confirm('Download this branded comparison? Make sure you have permission to share the photo and identifying details are removed.'))return;
  try{
    const card=signatureCard();
    downloadImage(card.toDataURL('image/png'),'sinister-strokes-chaos-reveal.png');
    notice.textContent='Signature card exported.';
  }catch(e){notice.textContent='Export unavailable: '+e.message;}
});
})();