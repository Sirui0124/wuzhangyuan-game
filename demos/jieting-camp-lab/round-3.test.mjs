import assert from 'node:assert/strict';
import test from 'node:test';
import { clues, inspectionLines, prompts, resourceEvidence, round, spots, stock } from './round-3.ts';

import {initial,retainedRolls,reportText,thirdOpening,thirdCommand,guided} from './rules.ts';

function walk(ids) {
  const done = [];
  const items = new Set();
  for (const id of ids) {
    const spot = spots.find(entry => entry.id === id);
    assert.ok(spot, id);
    if (done.includes(id) || (spot.need && !items.delete(spot.need))) continue;
    done.push(id);
    if (spot.give) items.add(spot.give);
  }
  return done;
}

test('三条实际路线能安顿 2000、3500、5000 名新增人员', () => {
  const routes = [
    [['grain', 'stock', 'rope', 'well', 'beds'], [5000, 5000, 2000], 2000],
    [['grain', 'grain-for-lodging', 'rope', 'well', 'beds'], [3500, 5000, 3500], 3500],
    [['rope', 'well', 'grain', 'stock', 'beds', 'straw', 'shed'], [5000, 5000, 5000], 5000],
  ];
  for (const [route, quantities, capacity] of routes) {
    const done = walk(route);
    assert.deepEqual(done, route);
    const { grain, water, beds } = stock(done);
    assert.deepEqual([grain, water, beds], quantities);
    assert.equal(Math.min(grain, water, beds), capacity);
    assert.deepEqual(resourceEvidence(done), [6, 7]);
  }
});

test('领了差物尚未交割，或缺任一样实备资源，当夜均不能添人', () => {
  for (const route of [
    [], ['stock', 'well', 'shed'], ['grain', 'rope', 'straw'],
    ['rope', 'well', 'beds'], ['grain', 'stock', 'beds'], ['grain', 'stock', 'rope', 'well'],
  ]) {
    assert.equal(Math.min(...Object.values(stock(walk(route)))), 0);
  }
  assert.deepEqual(resourceEvidence(walk(['rope', 'well', 'grain', 'beds'])), [7]);
  assert.deepEqual(resourceEvidence(walk(['grain', 'grain-for-lodging', 'rope'])), []);
  assert.deepEqual(resourceEvidence(walk(['grain', 'grain-for-lodging', 'rope', 'well'])), [6]);
  assert.deepEqual(resourceEvidence(walk(['straw', 'shed'])), []);
});

test('同一粮牌只结一笔，重复访问和重读存档不会多出粮铺', () => {
  for (const [first, other] of [['stock', 'grain-for-lodging'], ['grain-for-lodging', 'stock']]) {
    const done = walk(['grain', first, other, 'grain', 'rope', 'well', 'beds', 'straw', 'shed']);
    assert.ok(!done.includes(other));
    const saved = JSON.parse(JSON.stringify(done));
    assert.deepEqual(stock([...saved, first, other, 'shed']), stock(done));
    assert.deepEqual(resourceEvidence([...saved, 'well', 'beds']), [6, 7]);
    assert.equal(stock(done).beds, first === 'stock' ? 5000 : 6500);
    assert.equal(Math.min(...Object.values(stock(done))), first === 'stock' ? 5000 : 3500);
  }
});

test('证据编号、问话和热点符合第三轮导入约定', () => {
  assert.deepEqual(round.ids, [6, 7]);
  assert.equal(clues.length, round.ids.length);
  assert.equal(prompts.length, 4);
  assert.equal(new Set(spots.map(s => s.id)).size, spots.length);
  for (const spot of spots) {
    assert.equal(spot.round, 2);
    assert.ok(['water', 'cook', 'clerk'].includes(spot.zone));
    assert.equal(spot.p.length, 3);
    if (spot.need) assert.ok(spot.missing && spots.some(source => source.give === spot.need));
  }
});


test('只跟进上轮登记的托付，听过的铺位实情可在回帐时报告',()=>{
  const s={...initial(),index:2,known:[2,3,4,5,6,7],done:['stock','well','beds'],
    results:[{round:0,amount:200},{round:1,amount:80,evidence:[4]}]};
  assert.deepEqual(retainedRolls(s),[4]);
  assert.match(thirdOpening(s),/孟安的帖/);
  const beds=spots.find(p=>p.id==='beds'),well=spots.find(p=>p.id==='well');
  assert.match(JSON.stringify(inspectionLines(beds,retainedRolls(s))),/孟安托过我/);
  assert.equal(inspectionLines(well,retainedRolls(s)),well.lines);
  assert.doesNotMatch(reportText(s,7),/孟安/); // A save from before the conversation was added.
  s.checkedPetitions=[4];
  const earlier=reportText(s,7);
  s.done.push('shed');
  assert.deepEqual(guided(s,earlier).facts,[7]); // Kept a draft while going back to prepare the shed.
  assert.match(reportText(s,7),/孟安.*西棚/);
  s.results[1].amount=0;
  assert.deepEqual(retainedRolls(s),[]);
  assert.doesNotMatch(thirdOpening(s),/孟安/);
  assert.match(thirdCommand(s),/没有愿走的名册/);
});

test('换棚只报余粮和借宿期限，暂缓与缺水各有军令',()=>{
  const s={...initial(),index:2,done:['grain-for-lodging','well','beds'],known:[6,7],
    results:[{round:0,amount:100},{round:1,amount:120,evidence:[5]}]};
  assert.match(reportText(s,6),/只借今夜.*三千五百份/);
  s.verdict.requested=0;
  assert.match(thirdCommand(s),/先缓一缓/);
  delete s.verdict.requested;s.done=s.done.filter(id=>id!=='well');
  assert.match(thirdCommand(s),/水还没个准信/);
});
