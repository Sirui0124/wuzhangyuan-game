import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from './rules.ts';
import {applyClaims,decision,fileReceipt,firstOrder,freshCouncil,options,points,tierFor,valleyReceipt} from './council.ts';

function camp(){return {...initial(),c:freshCouncil()};}
function supplied(){
 const s=camp();s.choice=1;s.index=2;s.done=['stock','well','beds','muster'];
 s.c.keys=[['judge','doubt'],['roll-prints','scope','why-prints','terms-prints','blank'],['capacity','plan','grain','water','beds','muster','stay','prior']];
 return s;
}
test('百分制和双门槛',()=>{
 for(const [t,r,n] of [[70,75,5000],[69,75,3000],[70,74,3000],[45,50,3000],[44,100,1000],[100,49,1000]])assert.equal(tierFor(t,r),n);
 const s=camp();
 for(const [choice,n] of [[0,100],[1,200],[2,100]]){s.choice=choice;assert.equal(firstOrder(s),n);}
 s.choice=0;applyClaims(s,['judge','doubt','judge'],[]);assert.equal(firstOrder(s),300);
 const top=supplied();assert.deepEqual(points(top),{trust:100,reliability:100,signatures:600});
});
test('署名不是点名，姓名不是回单',()=>{
 const s=supplied();s.c.keys[2]=s.c.keys[2].filter(k=>k!=='muster');
 assert.equal(decision(s).cap,2000);assert.equal(decision(s).order,0);
 applyClaims(s,['muster'],[],800);
 const d=decision(s);assert.equal(d.order,800);
 const ids=valleyReceipt([...d.orderIds,...d.orderIds,'无此人']);assert.equal(ids.length,798);
 applyClaims(s,[],[],799);assert.equal(decision(s).order,798);
 applyClaims(s,['medical'],[]);assert.equal(decision(s).order,200);
 applyClaims(s,[],['medical']);assert.equal(decision(s).order,798);
 applyClaims(s,['hold'],[]);assert.equal(decision(s).cap,0);
});
test('查过未报、撤回、缺水与虚报',()=>{
 const s=supplied();applyClaims(s,[],['water']);assert.equal(decision(s).cap,0);
 applyClaims(s,['water'],[]);s.c.disputed=true;assert.equal(decision(s).cap,0);assert.equal(points(s).trust,90);
 s.c.disputed=false;s.c.corrected=true;assert.equal(points(s).trust,95);
 s.done=s.done.filter(k=>k!=='well');assert.equal(decision(s).cap,0);
});
test('同伴已交班且两人同批才签令',()=>{
 const s=supplied();s.c.keys[2]=s.c.keys[2].filter(k=>k!=='muster');s.done.push('pair');
 applyClaims(s,['pair'],[],1);assert.equal(decision(s).order,0);
 applyClaims(s,[],[],2);assert.deepEqual(decision(s).orderIds,['陈茂','阿全']);
});
test('拒签者和强线索保留各自来源',()=>{
 const s=camp();s.index=1;s.c.signed={aquan:'heard',prints:'refused',shi:'checked'};
 const words=options(s);assert.ok(!words['roll-prints']&&!words['check-aquan']);
 assert.ok(words['terms-aquan']&&words['check-shi']&&words['refuse-prints']);
 applyClaims(s,['roll-shi','scope','blank'],[]);assert.deepEqual(points(s),{trust:25,reliability:30,signatures:1});
});

test('只登记本次军令的回单，错令、重名和重递均不增兵',()=>{
 const s=supplied();s.c.orderId='调令甲';s.c.orderIds=['甲','乙'];s.c.stage='receipt';
 assert.equal(fileReceipt(s,{orderId:'前令',ids:['甲']}),false);
 assert.ok(fileReceipt(s,{orderId:'调令甲',ids:['甲','甲','丙']}));
 assert.equal(s.c.arrived,1);
 assert.equal(fileReceipt(s,{orderId:'调令甲',ids:['乙']}),false);assert.equal(s.c.arrived,1);
});
