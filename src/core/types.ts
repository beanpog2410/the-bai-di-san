import type { Prop } from './data';

export interface CardInst { uid: number; def: string; uses: number; merged?: Prop; free?: boolean }

export interface Profile {
  materials: number;
  storage: CardInst[];
  collection: Record<string, { intact: boolean }>;
  story: string[];
  runs: number; escapes: number; flares: number; deaths: number; quits: number;
  knowledge: Knowledge;
}
/** Những gì người chơi đã học được qua các chuyến (giữ cả khi gục). */
export interface Knowledge {
  creatures: Record<string, { seen: number; fought: number; weak: boolean; hp: boolean; pattern: boolean; sealed: boolean }>;
  signs: Record<string, Record<string, number>>;
  zones: string[];
}

export interface Creature { def: string; ambush: boolean; stacks: number }
export interface StopState {
  generated: true;
  visited: boolean;
  items: CardInst[];
  guardedUid: number | null;
  creature: Creature | null;
  event: { id: string; done: boolean } | null;
  sign: Sign | null;
  content: string;
  searched: number;
  picks: number;
  observed: boolean;
  searchFree: number[][];
  storyRead: boolean;
}
export type Sign = 'lap_lanh' | 'tieng_tho' | 'meo_mo';

export interface Loc { zone: string; stop: number }
export interface Path { to: Loc; label: string; compass: boolean; rareHint: boolean; route?: string; questSign?: boolean; kind: 'deeper' | 'back' | 'zone' | 'route' }

export interface Enemy {
  def: string; name: string; hp: number; maxHp: number; weak: Prop; idx: number; crack: boolean; interrupted: boolean;
  mutations: string[]; turnsAlive: number; holding: string | null; stacks: number; weaker: number; weakKnown: boolean;
}

export interface Combat {
  kind: 'fight' | 'gate';
  enemy: Enemy | null;
  turn: number; beats: number; vatUsed: boolean;
  block: number; reduce: number; evade: boolean; stun: boolean; noStab: boolean;
  dmgTurn: number; focus: number; doubleNext: boolean; ink: number;
  activeAn: string[]; anOpened: boolean;
  firstDonUsed: boolean; tookDamage: boolean; firstHitAbsorbed: boolean;
  rest: Record<string, number>; freeBasicUsed: boolean; firstAidUsed: boolean; foreseeUntil: number;
  waveReduce: number;
  hunter: boolean; fromStop: Loc | null;
  lastRested: string | null;
}

export interface Gate { zone: string; gate: 'dong' | 'tay'; turnsLeft: number; wave: number; waveIdx: number; nextBonus: number; burnTotal: number; burnReduced: number; defending: boolean; combat: Combat | null }

export type Pending =
  | { kind: 'teleport'; options: string[] }
  | { kind: 'trade'; give: number; options: string[] }
  | { kind: 'flee'; options: string[] }
  | { kind: 'story'; id: string };

export interface Run {
  seed: number;
  hp: number; maxHp: number; stability: number;
  loc: Loc;
  backpack: CardInst[];
  equip: CardInst | null;
  stops: Record<string, StopState>;
  paths: Path[];
  mode: 'stop' | 'combat' | 'gate';
  combat: Combat | null;
  gate: Gate | null;
  lingerCount: number;
  closed: string[];
  closureOrder: string[];
  closuresDone: number;
  gateOff: string | null;
  collapsed: boolean;
  hunter: { active: boolean; distance: number; defeated: boolean; weak: Prop; weakKnown?: boolean };
  follower: { stacks: number; countdown: number } | null;
  quest: string;
  visitedZones: string[];
  hideUsed: boolean; tradeUsed: boolean;
  revealClosures: boolean;
  routesUsed: string[];
  pending: Pending | null;
  actions: number; moves: number; fights: number;
  msgs: string[];
  storyFound: string[];
}

export interface Result {
  kind: 'escape' | 'flare' | 'dead' | 'quit';
  gate: 'dong' | 'tay' | null;
  pool: CardInst[];
  maxKeep: number;
  questDone: boolean;
  questName: string;
  reward: number;
  storyNew: string[];
  actions: number; moves: number; fights: number; stability: number; hp: number;
}
export interface Summary { kept: CardInst[]; newCollect: string[]; intactNew: string[]; result: Result }

export interface GameState {
  v: 1;
  rng: number;
  uid: number;
  screen: 'home' | 'run' | 'result' | 'summary';
  profile: Profile;
  homeQuest: string;
  homeBring: number | null;
  run: Run | null;
  result: Result | null;
  summary: Summary | null;
  log: Action[];
}

export type Action =
  | { t: 'setQuest'; q: string }
  | { t: 'setBring'; uid: number | null }
  | { t: 'startRun'; seed?: number }
  | { t: 'repair'; uid: number }
  | { t: 'dismantle'; uid: number }
  | { t: 'observe' }
  | { t: 'search' }
  | { t: 'pick'; uid: number }
  | { t: 'drop'; uid: number }
  | { t: 'merge'; main: number; sub: number }
  | { t: 'equip'; uid: number }
  | { t: 'unequip' }
  | { t: 'use'; uid: number }
  | { t: 'move'; i: number }
  | { t: 'engage' }
  | { t: 'event'; i: number; uid?: number }
  | { t: 'hide' }
  | { t: 'tradeOffer'; uid: number }
  | { t: 'tradePick'; i: number }
  | { t: 'cancel' }
  | { t: 'teleport'; zone: string }
  | { t: 'readStory' }
  | { t: 'signal' }
  | { t: 'giveUp' }
  | { t: 'play'; id: string }
  | { t: 'endTurn' }
  | { t: 'fleeStart' }
  | { t: 'flee'; zone: string; pay: 'hp' | number }
  | { t: 'gateDefend' }
  | { t: 'gateLoot' }
  | { t: 'gateBurn'; uids: number[] }
  | { t: 'keep'; uids: number[] }
  | { t: 'ack' };
