// Tái hiện trận mẫu trong Master doc: Người gác rỗng 24 máu.
import { newGame, step, sealThreshold } from '../src/core/engine';
import type { GameState } from '../src/core/types';
let s: GameState = newGame(1); s = step(s, { t: 'startRun', seed: 42 });
const r = s.run!; r.stability = 80; // mức Xao động? 80 là Yên: sinh vật yếu -1, tắt để giống ví dụ
r.stability = 60; r.closuresDone = 1;
const kinh = { uid: 900, def: 'manh_kinh', uses: 0 }; r.backpack.push(kinh);
// dựng trận trực tiếp
(s as any).run.mode = 'combat';
(s as any).run.combat = { kind: 'fight', enemy: { def: 'nguoi_gac', name: 'Người gác rỗng', hp: 24, maxHp: 24, weak: 'sang', idx: 0, crack: false, interrupted: false, mutations: [], turnsAlive: 0, holding: 'gai_leo', stacks: 0, weaker: 0 }, turn: 1, beats: 2, vatUsed: false, block: 0, reduce: 0, evade: false, stun: false, noStab: false, dmgTurn: 0, focus: 0, doubleNext: false, ink: 0, activeAn: [], anOpened: false, firstDonUsed: false, tookDamage: false, firstHitAbsorbed: false, rest: {}, freeBasicUsed: false, firstAidUsed: false, foreseeUntil: 0, waveReduce: 0, hunter: false, fromStop: r.loc, lastRested: null };
const hp0 = s.run!.hp;
s = step(s, { t: 'play', id: 'b:taptrung' }); s = step(s, { t: 'play', id: 'b:chem' });
console.log('Sau lượt 1, máu địch', s.run!.combat!.enemy!.hp, '(mong 16)'); s = step(s, { t: 'endTurn' });
console.log('Bị ngắt:', s.run!.combat!.enemy!.interrupted);
s = step(s, { t: 'play', id: 'b:do' }); s = step(s, { t: 'play', id: 'c:900' });
const e = s.run!.combat!.enemy!; console.log('Máu địch', e.hp, '(mong 9), vết rạn', e.crack, 'ngưỡng', sealThreshold(e), '(mong 12)');
s = step(s, { t: 'endTurn' }); console.log('Máu mình mất', hp0 - s.run!.hp, '(mong 0)');
const blank = s.run!.backpack.find(c => c.def === 'the_trong')!;
s = step(s, { t: 'play', id: 'c:' + blank.uid }); console.log('Sau phong ấn:', s.run!.mode, s.run!.backpack.map(c => c.def).join(','));
