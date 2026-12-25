import cardsJson from '../data/cards.json';
import enemiesJson from '../data/enemies.json';
import zonesJson from '../data/zones.json';
import configJson from '../data/config.json';
import eventsJson from '../data/events.json';
import storyJson from '../data/story.json';
import questsJson from '../data/quests.json';
import routesJson from '../data/routes.json';

export type Prop = 're' | 'sang' | 'bong' | 'suong';
export type Rarity = 'thuong' | 'hiem' | 'cuchiem' | 'dacbiet';
export type CardType = 'don' | 'the' | 'an' | 'vat' | 'trang' | 'nhiemvu';

export interface Fx {
  dmg?: number; hits?: number; bonusHidden?: number; ignoreHidden?: boolean; bonusUndamaged?: number; selfDmg?: number;
  block?: number; reduce?: number; heal?: number; stab?: number; focus?: number; stun?: boolean; noStab?: boolean;
  unrest?: boolean; foresee?: number; doubleNext?: boolean; beats?: number; evade?: boolean; ink?: number;
  teleport?: boolean; flare?: boolean; blank?: boolean;
  passive?: { endHeal?: number; firstBonus?: number; blockBonus?: number; weakBonus?: number; freeBasic?: boolean; allWeak?: boolean; endDmg?: number };
  equip?: { chemProp?: Prop; phanDmg?: number; phanProp?: Prop; doHeal?: number; firstHitZero?: boolean; lingerCap?: number; seeRare?: boolean };
}
export interface CardDef {
  id: string; name: string; type: CardType; rarity: Rarity; prop: Prop | null; text: string; fx: Fx;
  slot?: 'vukhi' | 'giap' | 'giay'; outside?: boolean; onlyOutside?: boolean; sealed?: boolean; mem?: string; basic?: boolean;
}
export interface Intent { k: 'atk' | 'windup' | 'heavy' | 'hide'; v?: number; broken?: number }
export interface EnemyDef { name: string; temper: 'hostile' | 'curious' | 'guard' | 'shy' | 'hunter'; temperText: string; hp: number; weak: Prop | 'random'; pattern: Intent[]; seal: string | null }
export interface StopDef { name: string; desc: string; items: [number, number]; safe?: boolean; creature?: boolean; story?: string; gateStop?: boolean; trade?: boolean; questItem?: string }
export interface ZoneDef {
  name: string; x: number; y: number; neighbors: string[]; special: string; pool: string[]; creatures: Record<string, number>; stops: StopDef[];
  truthful?: boolean; gate?: 'dong' | 'tay'; foresee?: boolean; lingerMult?: number; hide?: boolean; market?: boolean; rareBonus?: boolean; guarded?: boolean;
}
export interface EventOp { op: string; v?: number; filter?: string; rarity?: string; boost?: number }
export interface EventDef { kind: 'event' | 'phenomenon' | 'lost' | 'shortcut'; title: string; text: string; choices: { label: string; req?: { hpMin?: number; space?: boolean }; ops: EventOp[] }[] }
export interface RouteDef { id: string; from: { zone: string; stop: number }; to: { zone: string; stop: number }; label: string; cond: { maxStability?: number; hasCard?: string; quest?: string; notCarrying?: string }; quest?: boolean }

export const CFG = configJson;
export const CARDS: Record<string, CardDef> = {};
export const BASIC: Record<string, CardDef> = {};
for (const c of cardsJson.basic as any[]) { BASIC[c.id] = { ...c, rarity: 'dacbiet', prop: null, basic: true }; }
for (const c of [...cardsJson.found, ...cardsJson.sealed, ...cardsJson.quest] as any[]) { CARDS[c.id] = c as CardDef; }
export const FOUND_IDS: string[] = (cardsJson.found as any[]).map(c => c.id);
export const SEALED_IDS: string[] = (cardsJson.sealed as any[]).map(c => c.id);
export const COLLECTIBLE_IDS: string[] = [...FOUND_IDS, ...SEALED_IDS];
export const ENEMIES = enemiesJson as unknown as Record<string, EnemyDef>;
export const ZONES = zonesJson as unknown as Record<string, ZoneDef>;
export const ZONE_IDS = Object.keys(ZONES);
export const EVENTS = eventsJson as unknown as Record<string, EventDef>;
export const STORY = storyJson as Record<string, { title: string; where: string; text: string }>;
export const QUESTS = questsJson as Record<string, { name: string; title: string; text: string; reward: number; target?: number }>;
export const ROUTES = routesJson as unknown as RouteDef[];
export const PROPS: Prop[] = ['re', 'sang', 'bong', 'suong'];
export const PROP_NAME: Record<Prop, string> = { re: 'Rễ', sang: 'Ánh sáng', bong: 'Bóng', suong: 'Sương' };
export const TYPE_NAME: Record<CardType, string> = { don: 'Đòn', the: 'Thế', an: 'Ấn', vat: 'Vật', trang: 'Trang bị', nhiemvu: 'Nhiệm vụ' };
export const RARITY_NAME: Record<Rarity, string> = { thuong: 'Thường', hiem: 'Hiếm', cuchiem: 'Cực hiếm', dacbiet: 'Đặc biệt' };
export const SLOT_NAME = { vukhi: 'Vũ khí', giap: 'Giáp', giay: 'Giày' } as const;
export function cardDef(id: string): CardDef { const d = CARDS[id] || BASIC[id]; if (!d) throw new Error('Không có thẻ ' + id); return d; }
