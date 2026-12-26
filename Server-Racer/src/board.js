// 一覧は既存のフレームと判定を共有し、独自の収集・通知は行わない。
let boardOpen=false
function driveState(h){
 const n=level(h)
 if(n===3)return '整備中'
 const move=speed(h)?(h.status==='warn'?'減速':'走行'):'停止'
 return move+(n===2?'・黒煙':h.mem>=limits[1]?'・白煙':'')
}
function boardRows(){
 const term=$('findHost').value.trim().toLowerCase(),filter=$('grade').value
 const rows=all().filter(h=>(!filter||(filter==='issues'?!!(level(h)%3):String(level(h))===filter))&&
 [h.host,h.parent,state[level(h)],description(h),driveState(h)].join(' ').toLowerCase().includes(term))
 const key=$('sortHost').value
 if(key==='priority')rows.sort((a,b)=>level(b)%3-level(a)%3||(b.lag??-1)-(a.lag??-1))
 else if(key==='host')rows.sort((a,b)=>a.host.localeCompare(b.host,'ja',{numeric:true}))
 else if(key!=='index')rows.sort((a,b)=>(b[key]??-1)-(a[key]??-1))
 return rows
}
function renderBoard(){
 if(!boardOpen)return
 const matches=boardRows(),history=frames.slice(max(0,idx-23),idx+1)
 const active=document.activeElement,focusId=active?.dataset?.car,action=active?.dataset?.action
 const visible=matches.some(h=>h.host===selected)
 $('boardCount').textContent=matches.length+' / '+all().length+' 台'
 $('boardPick').textContent=selected+'　／　'+state[level(cur().g.get(selected))]+(visible?'':'（絞り込み対象外）')
 $('boardTime').textContent=cur().time
 $('boardFind').textContent=visible?'選択行へ':'絞り込みを解除して選択行へ'
 $('boardNone').hidden=!!matches.length
 $('boardBody').innerHTML=matches.map(h=>{
  const v=fleet.get(h.host),n=level(h),id=esc(h.host)
  const trace=history.map(f=>{
    const r=f.g.get(h.host),l=level(r)
    return '<i style="background:'+paint[l]+';height:'+[9,14,20,6][l]+'px" title="'+esc(f.time+'　'+state[l]+'　'+measured(r.lag,' ms')+'　'+description(r))+'"></i>'
  }).join('')
  return '<tr class="'+(h.host===selected?'picked':'')+'"><td><button data-car="'+id+'" data-action="pick" aria-pressed="'+(h.host===selected)+'"><small>#'+String(v.i+1).padStart(2,'0')+'</small>'+id+'</button></td>'+
  '<td><b style="color:'+paint[n]+'">'+['●','▲','×','◆'][n]+' '+state[n]+'</b></td>'+
  '<td>'+measured(h.lag,' ms')+'</td><td>'+measured(h.failures,' 回')+'</td>'+
  '<td><div class="laps">'+trace+'</div></td><td>'+driveState(h)+'</td>'+
  '<td><button data-car="'+id+'" data-action="chase" aria-label="'+id+' を追跡">追跡 →</button></td>'+
  '<td class="cause">'+esc(description(h))+'</td>'+
  ['cpu','mem','q','err','mb'].map((k,i)=>'<td>'+measured(h[k],['%','%','','',''][i])+'</td>').join('')+'<td>'+esc(h.parent||'—')+'</td></tr>'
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
 if(remember)try{localStorage.setItem('sr.listing',on?'1':'0')}catch{}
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
