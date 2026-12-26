// 一覧はサーキットと同じ時点・判定を使用する。
let boardOpen=false, boardKind=''
function boardLabel(h){
 return h.temp?slotLabel(h.temp):h.nomad?h.nomad.status:state[level(h)]
}
function driveState(h){
 const l=level(h),s=speed(h)
 if(h.temp)return !s?'停車':busy(h.temp)?'減速・白煙':l===1?'減速':activity(h.temp)==='RUNNING'?'走行・実行中':'走行'
 return (s?(l===1?'減速':'走行'):'停止')+(l===2?'・黒煙':l===1?'・白煙':'')
}
function boardSchema(h){
 const k=h.temp?'Temporal':h.nomad?'Nomad':'CSV'
 if(boardKind===k)return
 boardKind=k
 const t=!!h.temp,n=!!h.nomad
 const options=items=>Object.entries(items).map(([v,label])=>'<option value="'+v+'">'+label+'</option>').join('')
 $('grade').innerHTML=options({'':'全状態',issues:'要確認',...(t?{RUNNING:'RUNNING',IDLE:'IDLE',UNKNOWN:'UNKNOWN',OFFLINE:'OFFLINE',BUSY:'BUSY',Workflow:'Workflow',Activity:'Activity'}:n?Object.fromEntries(Object.keys(taskStates).map(s=>[s,s])):{ok:'正常',warn:'警告',bad:'障害',maint:'整備'})})
 $('sortHost').innerHTML=options({priority:'要確認を優先',index:'車番順',host:'名前順',...(t?{q:'滞留が多い順',missing:'未検出回数順'}:n?{restarts:'再起動回数順',server:'配置先順'}:{lag:'遅延順',cpu:'CPU 順',mem:'メモリ順'})})
 $('findHost').placeholder=t?'キュー・Identity・状態':n?'ジョブ・配置先・タスク':'ホスト名・上流・理由'
 $('boardTip').textContent=(t?'滞留はキュー・種別ごとの共有値　／　':'')+'判定履歴は最大24回　／　— は値なし'
 const cols=[t?'監視枠':n?'車番・EXE':'車番・ホスト','状態',...(t?['種別','滞留概算','検出 / 最低']:n?['ジョブ','配置先','再起動']:['遅延','連続失敗']),'判定履歴 → 最新','車両の様子','カメラ','判定理由',...(t?['Identity','処理の観測','未検出回数','最終アクセス','Namespace']:n?['タスク','グループ','直近イベント','詳細','Allocation ID','Namespace']:['CPU','メモリ','待ち','エラー','Mbps','上流'])]
 $('boardCols').innerHTML=cols.map(x=>'<th scope="col">'+x+'</th>').join('')
}
function boardRows(){
 const term=$('findHost').value.trim().toLowerCase(),f=$('grade').value,key=$('sortHost').value
 const rows=all().filter(h=>{
  const t=h.temp,n=h.nomad
  if(f&&!(f==='issues'?level(h)%3:t?(f==='BUSY'?busy(t):activity(t)===f||t.type===f):n?n.status===f:['ok','warn','bad','maint'][level(h)]===f))return false
  return [h.host,h.parent,boardLabel(h),description(h),driveState(h),...Object.values(t||n||{})].join(' ').toLowerCase().includes(term)
 })
 const score=h=>h.temp&&activity(h.temp)==='OFFLINE'?3:level(h)%3
 const val=h=>Number(h[key]??h.temp?.[key]??h.nomad?.[key]??-1)
 if(key==='priority')rows.sort((a,b)=>score(b)-score(a)||(b.q??-1)-(a.q??-1))
 else if(key==='host'||key==='server')rows.sort((a,b)=>(key==='host'?a.host:a.nomad.server).localeCompare(key==='host'?b.host:b.nomad.server,'ja',{numeric:true}))
 else if(key&&key!=='index')rows.sort((a,b)=>val(b)-val(a))
 return rows
}
function renderBoard(){
 if(!boardOpen)return
 boardSchema(all()[0])
 const matches=boardRows(),history=frames.slice(max(0,idx-23),idx+1)
 const active=document.activeElement,focusId=active?.dataset?.car,action=active?.dataset?.action
 const visible=matches.some(h=>h.host===selected)
 $('boardCount').textContent=boardKind+'　'+matches.length+' / '+all().length+(boardKind==='Temporal'?' 枠':' 件')
 $('boardPick').textContent=selected+'　／　'+boardLabel(cur().g.get(selected))+(visible?'':'（絞り込み対象外）')
 $('boardTime').textContent=cur().time
 $('boardFind').textContent=visible?'選択行へ':'絞り込みを解除して選択行へ'
 $('boardNone').hidden=!!matches.length
 const cells=(arr,wrap=false)=>arr.map(x=>'<td'+(wrap?' class="wrap"':'')+'>'+esc(x==null||x===''?'—':x)+'</td>').join('')
 $('boardBody').innerHTML=matches.map(h=>{
  const v=fleet.get(h.host),l=level(h),id=esc(h.host),t=h.temp,n=h.nomad
  const trace=history.map(f=>{
   const r=f.g.get(h.host),a=level(r)
   return '<i style="background:'+paint[a]+';height:'+[9,14,20,6][a]+'px" title="'+esc([f.time,boardLabel(r),description(r),r.temp?measured(r.q,' 件'):r.nomad?r.nomad.server:measured(r.lag,' ms')].join('　'))+'"></i>'
  }).join('')
  return '<tr class="'+(h.host===selected?'picked':'')+'"><td><button data-car="'+id+'" data-action="pick" aria-pressed="'+(h.host===selected)+'"><small>#'+String(v.i+1).padStart(2,'0')+'</small>'+id+'</button></td>'+
  '<td><b style="color:'+paint[l]+'">'+['●','▲','×','◆'][l]+' '+esc(boardLabel(h))+'</b><small class="subline">'+(t?(l?'要確認':'正常'):n?taskStates[n.status][1]:esc(h.status))+'</small></td>'+
  cells(t?[t.type,measured(h.q,' 件'),t.visible+' / '+t.minimum]:n?[n.job,n.server,n.restarts+' 回']:[measured(h.lag,' ms'),measured(h.failures,' 回')])+
  '<td><div class="laps">'+trace+'</div></td><td>'+driveState(h)+'</td><td><button data-car="'+id+'" data-action="chase" aria-label="'+id+' を追跡">追跡 →</button></td><td class="cause">'+esc(description(h))+'</td>'+
  (t?cells([t.identity,workLabels[t.execution],t.missing,t.lastAccess,t.namespace],true):n?cells([n.task,n.group,n.lastEvent,n.lastEventMessage,n.allocationId,n.namespace],true):cells([measured(h.cpu,'%'),measured(h.mem,'%'),h.q,h.err,h.mb,h.parent]))+'</tr>'
 }).join('')
 if(focusId)for(const btn of $('boardBody').querySelectorAll('button'))if(btn.dataset.car===focusId&&btn.dataset.action===action)btn.focus({preventScroll:true})
}
function showBoard(on,remember=true){
 boardOpen=on
 if(on){stopTour();healthySince=null}
 document.body.classList.toggle('listing',on)
 $('board').hidden=!on
 $('boardToggle').textContent=on?'サーキットへ':'監視一覧'
 $('boardToggle').setAttribute('aria-pressed',String(on))
 if(remember)try{localStorage.setItem('runtime.listing',on?'1':'0')}catch{}
 if(on){renderBoard();scrollPick()}else resize()
}
function scrollPick(){
 $('boardBody').querySelector('.picked')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
$('boardToggle').onclick=()=>showBoard(!boardOpen)
$('findHost').oninput=$('grade').onchange=$('sortHost').onchange=()=>{renderBoard();$('boardScroll').scrollTop=0}
$('boardFind').onclick=()=>{
 if(!boardRows().some(h=>h.host===selected))$('grade').value=$('findHost').value=''
 renderBoard();scrollPick()
}
$('boardBody').onclick=e=>{
 const btn=e.target.closest('button[data-car]')
 if(!btn)return
 const name=btn.dataset.car
 if(!cur().g.has(name))return
 if(btn.dataset.action==='chase'){
   followHost(name);$('boardToggle').focus({preventScroll:true})
 }else{choose(name);renderBoard()}
}
