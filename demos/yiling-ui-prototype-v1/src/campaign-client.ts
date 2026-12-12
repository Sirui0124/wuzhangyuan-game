import type {Front,Order} from './campaign-intent.js';
export type CrisisEvent={front:Front;round:number;eventId:string;delta:number;actualDelta?:number;before:number;after:number;text:string;source:string;snapshotHash:string};
export type CrisisAssessment={urgency:number;eligible:boolean;probability:number;mode?:'escorted'|'autonomous'|'blocked';autonomousEligible?:boolean;reasons:string[];components:Record<string,number>};
export type CrisisResolution=CrisisAssessment&{round:number;draw:number|null;outcome:'safe'|'holding'};
export type RouteStage={id:string;name:string;status:string;urgency?:number;assessment?:CrisisAssessment;lastResolution?:CrisisResolution};
export type FieldNote={front:Front;key:string;text:string;round:number};
export type Session={dialogueDefaults?:Partial<Record<Front,string[]>>;openingQuestions?:Partial<Record<Front,string>>;crisisRules?:{routeTactics?:number};fieldStory?:{notes:FieldNote[];requests:Record<string,{round:number;reply:string}>};routeVersion?:string;crisisEvents?:CrisisEvent[];routeInfo?:Partial<Record<Front,{suggestions:string[];stages:RouteStage[];searchVerified:boolean|null;location:string;urgency?:number;assessment?:CrisisAssessment}>>;roundLimit?:number;endReason?:string;lastReport?:{crisisEvents?:CrisisEvent[];narrative?:{paragraphs:{front:string;text:string;eventIds:string[]}[];source:string;promptVersion:string};pool?:{reserve:number;ready:number;outside:number};round:number;elapsed:number;ended:boolean;events:string[];fronts:{id:Front;before:number;after:number;status:string;assessment?:CrisisAssessment;lastCrisisEvent?:CrisisEvent;stages?:RouteStage[]}[];units:{id:string;name:string;target?:Front|null;task?:string;via?:string;eta?:number;wounded?:number;dead?:number;before:number;after:number;state:string;status:string}[]};scenarioId:string;total?:number;revision:number;round:number;phase:string;reserve:number;wounded:number;dead:number;difficulty:string;ended:boolean;grade:string|null;nextSendAt:number;facts:Record<string,boolean>;fronts:Record<Front,{status:string;urgency:number;deployment?:{escort:number;cover:number;escortReference:number;coverReference:number};assessment?:CrisisAssessment;lastCrisisEvent?:CrisisEvent;located?:boolean;responseFacts?:{scout?:boolean};localOrganization?:{retreatVerified:boolean;mobileGroup:boolean;verifiedRound:number;relief:number};stages?:RouteStage[];progress?:number;work?:number;openAt?:number}>;units:Record<string,{id:string;name?:string;men:number;status:string;at:string;state:string;target:Front|null;task:string;eta:number;pending?:Order}>;messages:{id:string;speaker:string;text:string;kind:string;front:Front|null;unit:string|null;round:number}[]};
export type OrderPreview={revision:number;reserve:number;freeSlots:number;arrivals:number[]};
export type SentDraft={key:string;text:string};
type Mutation={path:string;draft?:SentDraft;body:{scenarioId:string;requestId:string;expectedRevision:number;[key:string]:unknown}};
const params=new URLSearchParams(location.search);
export const integrated=params.get('campaign')==='1';
export const formal=integrated&&params.get('chapter')==='yiling';
export const SESSION_KEY=formal?'yiling-command-chapter-v1':integrated?'yiling-shared-campaign-v1':'yiling-shared-playtest-v1';
export function read<T>(key:string):T|null{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
export class CampaignClient{
 session:Session|null=null;busy=false;error='';pending:Mutation|null=null;
 constructor(private changed:()=>void){}
 private accept(s:Session){if(!s?.scenarioId||!s.fronts||!s.units||!Number.isInteger(s.reserve))throw Error('军情回执不完整。');if(formal&&(s.routeVersion!=='eight-front-20261118-v4'||s.roundLimit!==8))throw Object.assign(Error('此存档不是当前八路营救，请新开一局。'),{definite:true});if(this.session?.scenarioId===s.scenarioId&&this.session.revision>s.revision)return;this.session=s;const old=read<{id:string;history:string[]}>(SESSION_KEY);localStorage.setItem(SESSION_KEY,JSON.stringify({id:s.scenarioId,history:[...new Set([...(old?.history||[]),s.scenarioId])]}));}
 private async post(path:string,body:unknown){const expectedId=read<{id:string}>(SESSION_KEY)?.id||null;if(formal&&path!=='session'&&(body as {scenarioId?:string}).scenarioId!==expectedId)throw Object.assign(Error('军情已更新，请重新进入本章。'),{definite:true});const response=await fetch('/api/campaign/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(95000)});const data=await response.json();if(formal&&(read<{id:string}>(SESSION_KEY)?.id||null)!==expectedId)throw Object.assign(Error('军情已更新，请重新进入本章。'),{definite:true});if(data.session)this.accept(data.session);if(!response.ok)throw Object.assign(Error(data.error||'未收到回执。'),{definite:response.status<500||data.notCommitted===true});if(!data.session)throw Error('回执不完整。');return data.session as Session;}
 async choices(s:Session,front:Front,signal:AbortSignal){
  const response=await fetch('/api/campaign/choices',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({scenarioId:s.scenarioId,expectedRevision:s.revision,front}),signal});
  const data=await response.json();
  if(!response.ok){
   if(response.status===409&&data.session?.scenarioId===s.scenarioId&&this.session===s&&(!formal||read<{id:string}>(SESSION_KEY)?.id===s.scenarioId)){
    this.accept(data.session);this.changed();
   }
   throw Error('暂用本章问话。');
  }
  if(data.choices?.length!==2||!data.choices.every((q:unknown)=>typeof q==='string'&&q.trim()))throw Error('未收到两种问法。');
  return {choices:data.choices as string[],source:data.source as string};
 }
 async preview(orders:Order[]):Promise<OrderPreview>{
  const s=this.session;
  if(!s)throw Error('军情尚未读取。');
  const response=await fetch('/api/campaign/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenarioId:s.scenarioId,expectedRevision:s.revision,orders}),signal:AbortSignal.timeout(10000)});
  const data=await response.json();
  if(this.session?.scenarioId!==s.scenarioId || (formal && read<{id:string}>(SESSION_KEY)?.id!==s.scenarioId))throw Error('本局已更换，请重新预览军令。');
  if(data.session){this.accept(data.session);this.changed();}
  if(!response.ok)throw Error(data.error||'军令预览未完成，请重试。');
  return data.preview;
 }
 async load(fresh=false,difficulty='normal'){
  if(this.busy)throw Error('请等上一道回执。');this.busy=true;this.error='';this.changed();
  try{const pointer=read<{id:string}>(SESSION_KEY)?.id;if(formal&&this.session&&pointer!==this.session.scenarioId)throw Error('军情已更新，请重新进入本章。');const id=fresh?undefined:this.session?.scenarioId||pointer;const s=await this.post('session',{scenarioId:id,difficulty});this.pending=read<Mutation>('yiling-shared-pending-'+s.scenarioId);return s;}catch(e){this.error=(e as Error).message;throw e;}finally{this.busy=false;this.changed();}
 }
 async act(path:string,payload:Record<string,unknown>={},draft?:SentDraft){if(!this.session)throw Error('军情尚未读取。');if(this.pending)throw Error('上次回执待核实，请先重试。');return this.execute({path,draft,body:{...payload,scenarioId:this.session.scenarioId,requestId:crypto.randomUUID(),expectedRevision:this.session.revision}});}
 async retry(){if(!this.pending)throw Error('没有待核实请求。');return this.execute(this.pending);}
 async stopQuestion(){
  const current=this.pending;
  if(!this.busy||current?.path!=='chat')return;
  const {scenarioId,requestId,expectedRevision}=current.body;
  // Clearing pending locally could lose a reply already being saved.
  try{
   const response=await fetch('/api/campaign/stop-question',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({scenarioId,requestId,expectedRevision}),signal:AbortSignal.timeout(5000)});
   if(!response.ok||!(await response.json()).stopped)throw Error();
  }catch{
   if(this.busy&&this.pending===current)throw Error('尚未确认停止，请稍后重试。');
  }
 }
 private async execute(m:Mutation){if(this.busy)throw Error('请等上一道回执。');this.pending=m;localStorage.setItem('yiling-shared-pending-'+m.body.scenarioId,JSON.stringify(m));this.busy=true;this.error='';this.changed();
  try{const s=await this.post(m.path,m.body);this.pending=null;localStorage.removeItem('yiling-shared-pending-'+m.body.scenarioId);return s;}catch(e){if((e as {definite?:boolean}).definite){this.pending=null;localStorage.removeItem('yiling-shared-pending-'+m.body.scenarioId);}this.error=(e as Error).message;throw e;}finally{this.busy=false;this.changed();}
 }
}
