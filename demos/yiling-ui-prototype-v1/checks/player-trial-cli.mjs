// Isolated, player-visible interface for two model-controlled playthroughs.
// Reviewers must not inspect private saves, formulas or precomputed strategies.
import {mkdir,readFile,writeFile,appendFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {fresh,publicSession,FRONTS,TASKS} from '../campaign-engine.mjs';
import {createCampaignRuntime} from '../campaign-runtime.mjs';
import {routeGuidance} from '../route-config.mjs';

const [player,gameText,action,...args]=process.argv.slice(2),game=Number(gameText);
if(!['terra','sol','harness-check'].includes(player)||![1,2].includes(game))throw Error('Use terra|sol and game 1|2.');
const base=resolve('outputs/chapter-four-player-trials-20261118'),directory=join(base,'private',player,String(game));
await mkdir(directory,{recursive:true});
const pointer=join(directory,'session-id.txt');
const rt=createCampaignRuntime({directory,reportModel:false,eventModel:false});
let id;try{id=(await readFile(pointer,'utf8')).trim();}catch(e){if(e.code!=='ENOENT')throw e;}
const source=await readFile(new URL('../src/campaign-app.ts',import.meta.url),'utf8');
const lore=Object.fromEntries([...source.matchAll(/^ (\w+):\{image:.*?text:'([^']*)'\},?$/gm)].map(m=>[m[1],m[2]]));
lore.sha='火夜中，沙摩柯与部族失散。他听营口小卒说有人往谷中去，便独自追去；这条消息还没有核实。接应要先找到可靠的会合处，再把他与找到的部众带回。尚无消息的人不能算作已经接齐。';
function suggestions(s,id,r){if(id!=='fu')return routeGuidance(s,id);if(r.status==='home')return ['回营后感觉怎样？','那些弟兄的事，陛下会记得的。'];if(r.status==='safe')return ['你现在怎么样？','先随接应的人回营歇息吧。'];return s.facts.withdrawalAccepted?[Object.values(s.units).some(u=>u.target==='fu'&&u.task==='rescue'&&u.state==='active')?'接应的人已经到了，你现在怎样？':'等接应的人到了，就跟他们回来吧。','还有什么让你放心不下？']:s.facts.liubeiAliveVerified?['你是放不下战死的弟兄吗？','回去把他们死守的事告诉陛下，好吗？']:['你为什么不肯撤？','陛下的消息，你是听谁说的？'];}
const name=id=>FRONTS[id]?.name||id;
function visible(s){
 return {局次:game,已结算轮数:s.round,当前发令轮:s.ended?null:s.round+1,总轮数:s.roundLimit,已结束:s.ended,结果:s.grade||null,
  兵力:{总量:s.total,预备兵:s.reserve,伤员:s.wounded,阵亡:s.dead},
  队伍:Object.values(s.units).map(u=>({编号:u.id,名字:u.name||`第${u.id}队`,人数:u.men,状态:u.state,说明:u.status,目标:u.target?name(u.target):'营中',任务:TASKS[u.task]||null,剩余行军轮数:u.eta,待执行:u.pending?{任务:TASKS[u.pending.action],目标:name(u.pending.target)}:null})),
  各路:Object.entries(s.fronts).filter(([,r])=>r.status!=='locked').map(([id,r])=>({标识:id,人物:name(id),人物背景:lore[id],危机:r.urgency,状态:r.status,人员:r.stages?.map(st=>({名字:st.name,状态:st.status,危机:st.urgency})),当前消息:r.status==='home'?'已归营':r.status==='safe'?'已脱险，返程中':r.assessment?.mode==='autonomous'&&r.assessment.autonomousEligible?'已具备自行撤离条件，尚未收到脱险回报':'仍待接应',推荐问话:s.dialogueDefaults?.[id]??suggestions(s,id,r)})),
  最近往来:s.messages.slice(-34).map(m=>({轮:m.round,说话人:m.speaker,路线:m.front?name(m.front):null,内容:m.text})),
  本轮战报:s.lastReport?{轮:s.lastReport.round,事件:s.lastReport.events,兵力:s.lastReport.pool}:null};
}
if(action==='help'){
 console.log(JSON.stringify({目标:'8轮16时辰内尽量让各路人员脱险；已脱险算营救成功，无需等回营。返营后兵力才可复用。',规则:'默认2500人，甲队500+预备兵2000；新编100人为单位，同时最多5队，返程占名额。问话不推进时间，end结束本轮推进两时辰。',命令:{new:'创建本局，已有局不会重开',show:'查看可见军情与本章备用问话',choices:'choices 路线标识，查看当前两种问法，可择一传话或自行作答',chat:'chat 路线标识 "你的话"，使用实际NPC AI',orders:'orders "JSON数组"，每项{unit:"new"或队伍编号,target:路线标识,action:任务,men:新编人数,rush:true或false,via:"normal"或"side"}。现有队不填men也可。省略rush/via时使用界面默认的普通行军与常规道路。',end:'确认结束本轮',note:'note "你的判断、计划或困惑"'},任务:TASKS,说明:'rescue=接应护送；relieve=接替断后；suppress=压制追兵；scout=探查撤路；verify=核实刘备消息（傅肜）；signal=传撤离信号（傅肜）；retreat=撤回。普通行军可能需要多轮，急行军较快但增加损耗。只准玩这两局，不读私有存档、源码或攻略，不重置、回滚、改规则或代设说服。军报与事件使用实际事实回退，人物交谈走真实AI。'},null,2));process.exit(0);
}
if(action==='new'&&!id){
 // A seed is shared across the two models for each game. No selection by outcome.
 const seedFile=join(base,'private',`shared-seed-${game}.txt`);let seed;
 try{seed=Number(await readFile(seedFile,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;seed=randomBytes(4).readUInt32LE()||1;try{await writeFile(seedFile,String(seed),{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;seed=Number(await readFile(seedFile,'utf8'));}}
 const s=fresh({seed,total:2500});id=s.scenarioId;await writeFile(join(directory,id+'.json'),JSON.stringify(s));await writeFile(pointer,id);
}
if(!id)throw Error('先用new开局。');
let s=await rt.session(id),error,pair;
try{
 if(action==='choices')pair=await rt.choices({scenarioId:id,expectedRevision:s.revision,front:args[0]});
 else if(action==='chat')s=await rt.act('chat',{scenarioId:id,expectedRevision:s.revision,requestId:randomUUID(),front:args[0],text:args.slice(1).join(' ')});
 else if(action==='orders')s=await rt.act('orders',{scenarioId:id,expectedRevision:s.revision,requestId:randomUUID(),orders:JSON.parse(args.join(' ')).map(o=>({rush:false,via:'normal',...o}))});
 else if(action==='end')s=await rt.act('round',{scenarioId:id,expectedRevision:s.revision,requestId:randomUUID(),trigger:'endRound'});
 else if(action==='note'){}
 else if(!['new','show'].includes(action))throw Error('未知命令，请用help。');
}catch(e){error=e.message;s=await rt.session(id);}
const view=visible(s);await appendFile(join(base,`${player}-game-${game}.jsonl`),JSON.stringify({time:new Date().toISOString(),action,args,error,pair,view})+'\n');
console.log(JSON.stringify({...(pair?{当下问法:pair.choices,来源:pair.source}:{}),...(error?{错误:error}:{}),...(action==='note'?{笔记:args.join(' ')}:{}),...view},null,2));
