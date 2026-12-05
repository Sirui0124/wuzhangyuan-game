import * as first from './round-1.ts';
import * as second from './round-2.ts';
import * as third from './round-3.ts';
export const zones={
 water:{name:'山脚水站',point:[-13,4,28],eye:[-1,9,43],look:[-13,1,28],image:'water'},
 cook:{name:'半山灶棚',point:[18,4,10],eye:[31,9,23],look:[18,1,10],image:'cook'},
 clerk:{name:'山上营务帐',point:[0,6,-7],eye:[13,9,8],look:[0,1,-7],image:'clerk'}
} as const;
export type Zone=keyof typeof zones;

export const roadChats = {
 '07': {zone:'water', speaker:'抬水卒', lines:[
   {speaker:'抬水卒', text:'兄弟，帮我扶一把桶沿，我换个肩。'},
   {speaker:'我', text:'扶稳了。你慢慢换。'}
 ]},
 '12': {zone:'cook', speaker:'山道挑夫', lines:[
   {speaker:'山道挑夫', text:'这儿窄，我这担子横过来就堵了路。你先过吧。'},
   {speaker:'我', text:'你挑着担子，还是你先。我往里站站。'}
 ]}
} satisfies Record<string,{zone:Zone;speaker:string;lines:ReadingLine[]}>;

export type ReadingLine = string | {speaker:string;text:string};
export interface Spot{id:string;round:number;zone:Zone;name:string;p:number[];speaker:string;lines:ReadingLine[];need?:string;missing?:string;give?:string;clue?:number;checksPetition?:number}
export const spots:Spot[]=[...first.spots,...second.spots,...third.spots];
export const clues=[...first.clues,...second.clues,...third.clues];
export const rounds=[first.round,second.round,third.round];
export const prompts=[first.prompts,second.prompts,third.prompts];
export const {opening,orderLine}=first;
export const {petitions}=second;
export const {stock,resourceEvidence,inspectionLines}=third;
