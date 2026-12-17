import {randomBytes,randomInt,createHash,timingSafeEqual} from 'node:crypto'
const hash=v=>createHash('sha256').update(v).digest()
function check(ok,msg='Invalid request.',status=400){if(!ok)throw Object.assign(Error(msg),{status})}
function field(v,max){
 check(typeof v==='string' && !/[\p{Cc}\p{Cf}]/u.test(v),'Check the text fields.')
 v=v.normalize('NFKC').trim().replace(/\s+/g,' ')
 check(v.length>0&&v.length<=max,'Fill in every field within its length limit.')
 return v
}
function draw(teams){
 const ids=teams.map(t=>t.id)
 for(let i=ids.length-1;i>0;i--){const j=randomInt(i+1);[ids[i],ids[j]]=[ids[j],ids[i]]}
 let size=2
 while(size<ids.length)size*=2
 const rounds=[]
 for(let n=size/2;n>=1;n/=2)rounds.push(Array.from({length:n},()=>({slots:[null,null],winner:null})))
 const first=rounds[0]
 first.forEach((m,i)=>m.slots[0]=ids[i])
 let order=[0]
 while(order.length<first.length)order=order.flatMap(x=>[x,order.length*2-1-x])
 ids.slice(first.length).forEach((id,i)=>first[order[i]].slots[1]=id)
 first.forEach((m,i)=>{if(!m.slots[1]){m.bye=true;advance(rounds,0,i,m.slots[0])}})
 return rounds
}
function advance(rounds,r,i,id){
 const match=rounds[r][i]
 if(match.winner===id)return
 match.winner=id
 const next=rounds[r+1]?.[i>>1]
 if(next){advance(rounds,r+1,i>>1,null);next.slots[i%2]=id}
}

async function database(version,data){
 const {SUPABASE_URL:url,SUPABASE_SECRET_KEY:key}=process.env
 check(/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)&&key?.startsWith('sb_secret_'),'Database configuration missing.',503)
 const endpoint=url.replace(/\/$/,'')+'/rest/v1/ifc_tournament?id=eq.1'
 const result=await fetch(endpoint+(data?'&version=eq.'+version:''),{
 method:data?'PATCH':'GET',cache:'no-store',redirect:'error',
 headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=representation'},
 body:data?JSON.stringify({version:version+1,data}):undefined
 })
 check(result.ok,'Tournament storage unavailable.',503)
 return (await result.json())[0]
}
export default {async fetch(req){
 const headers=new Headers({'Cache-Control':'private, no-store'})
 const reply=(status,value)=>Response.json(value,{status,headers})
 try{
 const secret=process.env.ADMIN_PASSWORD
 check(secret?.length>=16,'Admin configuration missing.',503)
 const post=req.method==='POST'
 check(post||req.method==='GET')
 let p={}
 if(post){
 check(req.headers.get('content-type')==='application/json'&&req.headers.get('x-ifc')==='1')
 const raw=await req.text()
 check(raw.length<4096)
 try{p=JSON.parse(raw)}catch{check(false)}
 check(p&&typeof p.action==='string')
 }
 const token=req.headers.get('cookie')?.match(/(?:^|; *)__Host-ifc=([a-f0-9]{64})(?:;|$)/)?.[1]
 const digest=v=>hash(secret+':'+v).toString('hex')
 for(let retry=0;retry<6;retry++){
 const {version,data}=await database()
 const {event:state,sessions,attempts}=data,{teams,rounds}=state
 const now=Date.now()
 let admin=!!token&&sessions[digest(token)]>now
 let cookie,invalid=false
 if(post){
 for(const k in sessions)if(sessions[k]<=now)delete sessions[k]
 for(const k in attempts)if(attempts[k].end<=now)delete attempts[k]
 if(p.action==='login'){
 const ip=digest(req.headers.get('x-vercel-forwarded-for')||'local')
 const counter=attempts[ip]??={end:now+60000,count:0}
 check(counter.count<8,'Try again in one minute.',429)
 if(typeof p.password!=='string'||!timingSafeEqual(hash(secret),hash(p.password))){
 counter.count++;invalid=true
 }else{
 delete attempts[ip]
 if(token)delete sessions[digest(token)]
 cookie=randomBytes(32).toString('hex')
 sessions[digest(cookie)]=now+43200000
 admin=true
 }
 }else if(p.action==='logout'){
 if(token)delete sessions[digest(token)]
 cookie='';admin=false
 }else{
 if(p.action==='register'){
 check(state.open&&!rounds.length&&teams.length<32,'Registration is closed.')
 const name=field(p.name,36),captain=field(p.captain,60),partner=field(p.partner,60),email=field(p.email,150).toLowerCase()
 check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid captain email.')
 check(!teams.some(t=>t.name.toLowerCase()===name.toLowerCase()),'That team name is taken.')
 check(!teams.some(t=>t.email===email),'That captain email is already registered.')
 teams.push({id:randomBytes(8).toString('hex'),name,captain,partner,email})
 }else{
 check(admin,'Sign in as an admin first.',403)
 check(p.rev===state.rev,'The tournament changed. Refresh and try again.',409)
 if(p.action==='win'){
 const m=rounds[p.r]?.[p.i]
 check(Number.isInteger(p.r)&&Number.isInteger(p.i)&&m&&!m.bye&&m.slots.every(Boolean)&&m.slots.includes(p.id))
 advance(rounds,p.r,p.i,p.id)
 }else if(p.action==='reset'){state.rounds=[];state.open=false}
 else{
 check(!rounds.length,'The bracket has started.')
 if(p.action==='toggle')state.open=!state.open
 else if(p.action==='remove')state.teams=teams.filter(t=>t.id!==p.id)
 else if(p.action==='start'){check(teams.length>=2,'Register at least two teams.');state.open=false;state.rounds=draw(teams)}
 else check(false)
 }
 }
 state.rev++

 }
 if(!await database(version,data))continue
 check(!invalid,'Incorrect password.',401)
 if(cookie!==undefined)headers.set('Set-Cookie','__Host-ifc='+cookie+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(cookie?43200:0))
 }
 return reply(200,{...state,admin,teams:admin?state.teams:state.teams.map(({id,name})=>({id,name}))})
 }
 return reply(409,{error:'Another update just came in. Please try again.'})
 }catch(e){return reply(e.status||500,{error:e.status?e.message:'Could not reach tournament storage. Please retry.'})}
}}
