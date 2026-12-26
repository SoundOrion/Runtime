const models=[],skies=[],choices=new Map()
for(const line of $('assets').textContent.trim().split(/\s+/)){
 const [kind,name,ext,bytes]=line.split('|')
 const title=decodeURIComponent(name),img=new Image()
 img.onerror=()=>showAlert('画像の読み込み失敗 '+title)
 img.src='data:image/'+ext+';base64,'+bytes
 if(kind==='sky'||kind==='background'){
 const count=kind==='sky'?3:1
 for(let i=0;i<count;i++)skies.push({img,count,i,title:title==='default'&&count===3?['富士','東京','未来'][i]:title+(count===3?' '+(i+1):'')})
 }else models.push({img,title,kind,skins:[]})
}
function displayName(s){
 if(s.count===3&&s.title.startsWith('kyoto '))return ['京都・桜','京都・宵','京都・雲海'][s.i]
 if(s.count===3&&s.title.startsWith('underwater '))return ['珊瑚礁','深海','沈没都市'][s.i]
 return s.title
}
function options(id,names){$(id).innerHTML=names.map(t=>'<option>'+esc(t)+'</option>').join('')}
options('scene',skies.map(displayName))
options('model',['混走',...models.map(m=>m.title)])
options('individual',['全体設定に従う',...models.map(m=>m.title)])
let scene=max(0,skies.findIndex(s=>s.title==='富士')),model=1
$('scene').selectedIndex=scene
$('model').selectedIndex=model
$('model').onchange=e=>{model=e.target.selectedIndex;choices.clear();$('individual').selectedIndex=0}
$('individual').onchange=e=>choices.set(selected,e.target.selectedIndex)
let sideStyle=0, policy=0, group='gt', assignments=new Map()
function vehicle(a){let override=choices.get(a.h.host);if(override)return models[override-1];if(policy){if(!assignments.has(a.h.host)){let pool=models.filter(m=>m.kind===group);assignments.set(a.h.host,pool[Math.floor(Math.random()*pool.length)]||models[0])}return assignments.get(a.h.host)}return models[(model||1)-1]}
function roadside(){if(sideStyle)return sideStyle;let t=skies[scene].title.toLowerCase();return /underwater|海中|深海/.test(t)?5:/東京|city|tokyo/.test(t)?2:/未来|orbit|space|宇宙/.test(t)?3:/富士|circuit/.test(t)?1:4}
function setupLaunch(){
 const groups=[...new Set(models.map(m=>m.kind))];options('launchGroup',groups);$('launchGroup').selectedIndex=Math.max(0,groups.indexOf(group));options('launchScene',skies.map(displayName));$('launchScene').selectedIndex=scene;
 function listModels(){let pool=models.filter(m=>m.kind===groups[$('launchGroup').selectedIndex]);options('launchModel',pool.map(m=>m.title));$('launchModel').selectedIndex=Math.max(0,pool.indexOf(models[model-1]));}
 function preview(){
 const sky=skies[$('launchScene').selectedIndex],cv=$('launchPreview'),ctx=cv.getContext('2d')
 if(!sky?.img.width)return
 const th=sky.img.height/sky.count
 ctx.drawImage(sky.img,0,sky.i*th,sky.img.width,th,0,0,cv.width,cv.height)
 let g=ctx.createLinearGradient(0,75,0,cv.height)
 g.addColorStop(0,'#05102400');g.addColorStop(1,'#040e20ed');ctx.fillStyle=g;ctx.fillRect(0,0,cv.width,cv.height)
 let pool=models.filter(m=>m.kind===groups[$('launchGroup').selectedIndex])
 let random=$('launchPolicy').selectedIndex===1
 $('launchModel').disabled=random
 let m=pool[random?0:$('launchModel').selectedIndex]
 if(m?.img.width){
 let z=min(320/m.img.width,150/m.img.height)
 ctx.save();ctx.shadowColor='#020514cc';ctx.shadowBlur=18;ctx.shadowOffsetY=9
 ctx.drawImage(m.img,cv.width-32-m.img.width*z,cv.height-18-m.img.height*z,m.img.width*z,m.img.height*z);ctx.restore()
 }
 ctx.fillStyle='#ffffff';ctx.font='italic bold 25px Arial'
 ctx.fillText((random?'RANDOM  /  '+pool.length+'  MODELS':m?.title||'').toUpperCase(),28,cv.height-24,490)
 }
 $('launchGroup').onchange=()=>{listModels();preview()}
 for(let id of ['launchScene','launchPolicy','launchModel'])$(id).onchange=preview
 for(let item of [...skies,...models])item.img.addEventListener('load',preview)
 listModels();preview()
 $('garage').onclick=()=>{editRoute();$('runMode').selectedIndex=tour?1:0;healthySince=null;$('launch').hidden=false;preview()};$('startRace').onclick=()=>{if(!commitRoute())return;const old=[group,policy,model].join();scene=$('launchScene').selectedIndex;sideStyle=$('sideStyle').selectedIndex;group=groups[$('launchGroup').selectedIndex];policy=$('launchPolicy').selectedIndex;model=models.indexOf(models.filter(m=>m.kind===group)[$('launchModel').selectedIndex])+1;if(old!==[group,policy,model].join()){choices.clear();assignments.clear()};$('scene').selectedIndex=scene;$('model').selectedIndex=model;$('individual').selectedIndex=choices.get(selected)||0;$('launch').hidden=true;
 let n=$('runMode').selectedIndex
 showBoard(n===3)
 stopTour();switchTo(0)
 if(n===1)$('tour').click()
 if(n===2)enterRace()
 };
 const f=new URLSearchParams(location.search);$('launch').hidden=f.get('live')==='1'||f.get('wall')==='1'||f.get('tour')==='1'||f.get('start')==='1'||!!window.chrome?.webview;
}
setupLaunch();
