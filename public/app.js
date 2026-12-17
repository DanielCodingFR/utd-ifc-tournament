const $=s=>document.querySelector(s)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let state,reading=false,busy=false,receipt=''
const entry=$('#entry'),login=$('#login'),dialog=$('dialog')
function render(){
 if(!state)return
 const {admin,teams,rounds,open}=state,n=teams.length,live=rounds.length>0,available=open&&!live&&n<32
 const page=['#teams','#register'].includes(location.hash)?location.hash:'#bracket'
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash===page))
 $('#home').hidden=page==='#bracket'
 $('#roster').hidden=page!=='#teams'
 $('#signup').hidden=page==='#teams'
 $('#board').hidden=page!=='#bracket'
 $('#admin span').textContent=admin?'Sign out':'Admin'
 $('#controls').innerHTML=admin?'<b>Admin controls</b>'+(live?'<button data-act="reset" class="outline">Clear bracket</button>':'<button class="outline" data-act="toggle">'+(open?'Pause':'Reopen')+' registration</button><button data-act="start" '+(n<2?'disabled':'')+'>Start tournament</button>'):''
 $('#status').textContent=available?(32-n)+' of 32 spots left':live?'Started':n===32?'Full':'Paused'
 $('#status').className=available?'':'closed'
 entry.hidden=!available||!!receipt
 $('#intro').textContent=receipt?'':available?'One entry per pair.':live?'Registration has ended. Follow the bracket for results.':n===32?'All 32 spots have been filled.':'Registration is currently paused.'
 $('#receipt').hidden=!receipt
 $('#receipt').innerHTML='<h3>You’re registered!</h3><p>'+esc(receipt)+' is on the team list.</p><a class="join" href="#bracket">View bracket →</a><button data-act="again">Register another team</button>'
 $('#count').textContent=n+' / 32'
 $('progress').value=n
 $('#list').innerHTML=teams.map((t,i)=>'<div class="team"><span>'+String(i+1).padStart(2,'0')+'</span><div><b>'+esc(t.name)+'</b>'+(admin?'<small>'+esc(t.captain)+' &amp; '+esc(t.partner)+'<br>'+esc(t.email)+'</small>':'')+'</div>'+(admin&&!live?'<button class="outline" data-act="remove" data-id="'+t.id+'">Remove</button>':'')+'</div>').join('')||'<div class="empty"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="10" r="5"/><path d="M2 27v-3a10 8 0 0120 0v3M21 5a5 5 0 010 10M24 18q6 1 6 9"/></svg><h3>No teams yet</h3><p>'+(available?'Be the first to register.':'Teams will appear here.')+'</p></div>'
 const name=id=>esc(teams.find(t=>t.id===id)?.name||'Waiting')
 const display=live?rounds:[[{},{}],[{}]].map(round=>round.map(()=>({slots:[null,null]})))
 const trophy='<svg width="46" height="46" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M12 7H4Q4 23 17 23M36 7H44Q44 23 31 23M24 29V40M14 43H34M18 39H30"/><path fill="#ff8a4c" d="M12 4H36Q36 29 24 29Q12 29 12 4Z"/><path stroke="none" fill="currentColor" d="M24 8l2 5h5l-4 3 1 5-4-3-4 3 1-5-4-3h5Z"/></svg>'
 const status=live?(rounds.at(-1)[0].winner?'Final results':'In progress'):available?'Waiting for the draw':n===32?'Field full · Waiting for the draw':'Registration paused'

 const champ=rounds.at(-1)?.[0].winner
 const board=$('#board'),scroll=$('.tree')?.scrollLeft||0
 board.innerHTML=`<div class="boardhead"><div><h2><span>Tournament </span>bracket</h2>
 <div class="line"><strong>${status}</strong> <a href="#teams">${n} / 32 teams</a></div></div>
 ${available?'<a class="join" href="#register">Register team <span>→</span></a>':''}</div>
 ${live&&admin?'<p>Select a winner to advance. Select the other team to correct a result.</p>':''}
 <small class="swipe">Swipe left to see the champion →</small><div class="tree" tabindex="0" aria-label="Tournament rounds">`+display.map((round,r)=>'<div class="round"><h3>'+({1:'Final',2:'Semifinals',4:'Quarterfinals'}[round.length]||'Round '+(r+1))+'</h3>'+round.map((m,i)=>'<div class="slot"><div class="match">'+m.slots.map(id=>{
 const clickable=admin&&m.slots.every(Boolean)&&m.winner!==id,tag=clickable?'button':'div',won=id&&m.winner===id
 return '<'+tag+(clickable?' data-act="win" data-r="'+r+'" data-i="'+i+'" data-id="'+id+'"':'')+(won?' class="won"':!id?' class="pending"':'')+'>'+(won?'✓ ':'')+(m.bye&&!id?'Bye':name(id))+'</'+tag+'>'
 }).join('')+'</div></div>').join('')+'</div>').join('')+
 `<div class="round victor"><h3>Champion</h3><div class="slot"><div class="cup">${trophy}<b>${champ?name(champ):'To be decided'}</b></div></div></div></div>`+
 (!live?'<p class="caption">Preview of the final rounds. The full bracket appears when the organizer draws the teams.</p>':'')
 if($('.tree'))$('.tree').scrollLeft=scroll
}
async function api(payload,form){
 if(busy||(!payload&&reading))return
 if(payload)busy=true;else reading=true
 const error=form?form.querySelector('.error'):$('#notice')
 if(form)error.textContent=''
 try{
 const response=await fetch('/api/event',payload?{method:'POST',headers:{'Content-Type':'application/json','X-IFC':'1'},body:JSON.stringify({...payload,rev:state?.rev})}:{})
 const data=await response.json();if(!payload&&(busy||data.rev<state?.rev))return
 if(!response.ok)throw Error(data.error)
 const changed=!state||data.rev!==state.rev||state.admin!==data.admin
 state=data
 if(payload?.action==='login'){dialog.close();login.reset()}
 if(payload?.action==='register'){receipt=payload.name;entry.reset()}
 if(payload?.action==='start')location.hash='bracket'
 if(payload?.action==='reset')location.hash='teams'
 if(payload||changed||$('#notice').dataset.offline){$('#notice').textContent='';delete $('#notice').dataset.offline}
 if(payload||changed)render()
 }catch(e){
 if(!payload)$('#notice').dataset.offline='1'
 error.textContent=e instanceof TypeError?'Connection lost. Check the team list before retrying.':e.message
 }finally{if(payload)busy=false;else reading=false}
}
for(const form of [entry,login])form.onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 const button=form.querySelector(':scope > button')
 button.disabled=true
 await api({action:form===entry?'register':'login',...Object.fromEntries(new FormData(form))},form)
 button.disabled=false
}
$('#admin').onclick=()=>state?.admin?api({action:'logout'}):dialog.showModal()
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{login.reset();login.querySelector('.error').textContent=''}
document.onclick=e=>{
 const d=e.target.closest('[data-act]')?.dataset
 if(!d)return
 const action=d.act,id=d.id,r=Number(d.r),i=Number(d.i)
 if(action==='again'){receipt='';render();return}
 const team=state.teams.find(t=>t.id===id)?.name
 const msg={reset:'Erase all results and keep the roster? Registration will be paused.',remove:'Remove '+team+' from the roster?',start:'Close registration and randomly seed '+state.teams.length+' teams?',win:state.rounds[r]?.[i]?.winner?'Change the winner to '+team+'? Later results that depend on this match will be cleared.':'Advance '+team+'?'}[action]
 if(!msg||confirm(msg))api({action,id,r,i})
}
window.onhashchange=render
api()
setInterval(()=>{if(!document.hidden&&!dialog.open)api()},4000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)api()})





