/**
 * EON / PRIMORDIA — Primal Language, Counting, Expression & Cave Rune System
 * Deterministic data + generator. The decision layer emits only an AgentDecision;
 * utterances, translations, and 26-state facial expression specs resolve here.
 */

export type ProtoKey =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M'
  | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';

export type ProtoDigit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

export type LexCategory = 'survival' | 'social' | 'environment' | 'action' | 'warning' | 'identity';

export const LEX_CATEGORY_COLORS: Record<LexCategory, string> = {
  survival: '#C06A3E',
  social: '#8E7A3C',
  environment: '#5B7A5B',
  action: '#7c7569',
  warning: '#8C3B2E',
  identity: '#C7B294',
};

export interface ProtoLexiconEntry {
  key: ProtoKey;
  root: string;
  meaning: string;
  category: LexCategory;
  pictograph: string;
}

export interface ProtoDigitEntry {
  digit: ProtoDigit;
  root: string;
  gesture: string;
  tally: string;
}

export const PROTO_KEYS: readonly ProtoKey[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];

export const PROTO_LEXICON: Record<ProtoKey, ProtoLexiconEntry> = {
  A: { key: 'A', root: 'Aka',  meaning: 'fire',               category: 'survival',    pictograph: 'upward flame triangle with two small rays' },
  B: { key: 'B', root: 'Bur',  meaning: 'water',              category: 'survival',    pictograph: 'two horizontal wavy lines' },
  C: { key: 'C', root: 'Cho',  meaning: 'stone / tool',       category: 'action',      pictograph: 'wedge-shaped triangle with a short tail' },
  D: { key: 'D', root: 'Dun',  meaning: 'danger',             category: 'warning',     pictograph: 'jagged zigzag line with one dot eye' },
  E: { key: 'E', root: 'Eth',  meaning: 'eat',                category: 'survival',    pictograph: 'open circle with a filled dot inside' },
  F: { key: 'F', root: 'Fru',  meaning: 'fruit / gather',     category: 'survival',    pictograph: 'small circle resting on a short stem' },
  G: { key: 'G', root: 'Gol',  meaning: 'group / tribe',      category: 'social',      pictograph: 'three short vertical strokes joined at the base' },
  H: { key: 'H', root: 'Hra',  meaning: 'home / shelter',     category: 'environment', pictograph: 'triangle roof over a horizontal ground line' },
  I: { key: 'I', root: 'Ith',  meaning: 'I / self',           category: 'identity',    pictograph: 'single vertical stroke' },
  J: { key: 'J', root: 'Jen',  meaning: 'friend / ally',      category: 'social',      pictograph: 'two circles touching side by side' },
  K: { key: 'K', root: 'Ka',   meaning: 'find / discover',    category: 'action',      pictograph: 'open hand outline, fingers spread' },
  L: { key: 'L', root: 'Lun',  meaning: 'moon / night',       category: 'environment', pictograph: 'thin crescent shape' },
  M: { key: 'M', root: 'Mok',  meaning: 'mother / elder',     category: 'identity',    pictograph: 'circle with two small dots beneath it' },
  N: { key: 'N', root: 'Nar',  meaning: 'no / stop',          category: 'warning',     pictograph: 'horizontal line crossed by an X' },
  O: { key: 'O', root: 'Oru',  meaning: 'sun / day',          category: 'environment', pictograph: 'circle with short rays radiating outward' },
  P: { key: 'P', root: 'Pil',  meaning: 'path / travel',      category: 'action',      pictograph: 'dashed line ending in an arrowhead' },
  Q: { key: 'Q', root: 'Qir',  meaning: 'hide / quiet',       category: 'warning',     pictograph: 'low curved shape tucked beneath a line' },
  R: { key: 'R', root: 'Rok',  meaning: 'rest / sleep',       category: 'survival',    pictograph: 'two closed crescent lines side by side' },
  S: { key: 'S', root: 'Sha',  meaning: 'sky / rain',         category: 'environment', pictograph: 'short vertical dashes falling from a line' },
  T: { key: 'T', root: 'Tok',  meaning: 'you / other',        category: 'identity',    pictograph: 'vertical stroke with an outward arrow beside it' },
  U: { key: 'U', root: 'Uva',  meaning: 'up / climb',         category: 'action',      pictograph: 'single upward arrow' },
  V: { key: 'V', root: 'Vel',  meaning: 'fear / flee',        category: 'warning',     pictograph: 'zigzag of running legs' },
  W: { key: 'W', root: 'Wen',  meaning: 'want / need',        category: 'social',      pictograph: 'open hand reaching forward' },
  X: { key: 'X', root: 'Xel',  meaning: 'mark / territory',   category: 'identity',    pictograph: 'bold X shape' },
  Y: { key: 'Y', root: 'Yem',  meaning: 'yes / agree',        category: 'social',      pictograph: 'small checkmark tick' },
  Z: { key: 'Z', root: 'Zor',  meaning: 'strength / energy',  category: 'action',      pictograph: 'bold jagged lightning zigzag' },
};

export const PROTO_DIGITS: Record<ProtoDigit, ProtoDigitEntry> = {
  '0': { digit: '0', root: 'Mu',     gesture: 'closed fist',                     tally: '○' },
  '1': { digit: '1', root: 'Ta',     gesture: 'index finger raised',             tally: '|' },
  '2': { digit: '2', root: 'Tiv',    gesture: 'index + middle raised',           tally: '||' },
  '3': { digit: '3', root: 'Tri',    gesture: 'three fingers raised',            tally: '|||' },
  '4': { digit: '4', root: 'Fen',    gesture: 'four fingers raised',             tally: '||||' },
  '5': { digit: '5', root: 'Han',    gesture: 'open palm, full hand',            tally: '||||/' },
  '6': { digit: '6', root: 'Hanta',  gesture: 'open hand + 1 finger other hand', tally: '||||/ |' },
  '7': { digit: '7', root: 'Hantiv', gesture: 'open hand + 2 fingers other hand',tally: '||||/ ||' },
  '8': { digit: '8', root: 'Hantri', gesture: 'open hand + 3 fingers other hand',tally: '||||/ |||' },
  '9': { digit: '9', root: 'Hanfen', gesture: 'open hand + 4 fingers other hand',tally: '||||/ ||||' },
};

export interface AgentUtterance {
  raw: string;
  translation: string;
}

export function buildUtterance(
  action: ProtoKey,
  resource: ProtoKey,
  quantity: ProtoDigit,
  addressing?: ProtoKey,
): AgentUtterance {
  const a = PROTO_LEXICON[action];
  const r = PROTO_LEXICON[resource];
  const q = PROTO_DIGITS[quantity];
  const prefix = addressing ? `${PROTO_LEXICON[addressing].root}, ` : '';
  const raw = `${prefix}${a.root}-${r.root} ${q.root}!`;

  const verb = a.meaning.split(' / ')[0];
  const noun = r.meaning.split(' / ')[0];
  const qty = quantity === '0' ? 'no' : quantity;
  const addr = addressing ? `(${PROTO_LEXICON[addressing].meaning.split(' / ')[0]}) ` : '';
  const translation = `${addr}I ${verb} ${qty} ${noun}!`;

  return { raw, translation };
}

export type EyeShape =
  | 'wide'
  | 'narrow'
  | 'half'
  | 'closed'
  | 'closed-happy'
  | 'droopy'
  | 'asymmetric'
  | 'scanning'
  | 'wide-small-pupil';

export type BrowShape =
  | 'raised'
  | 'flat'
  | 'furrowed'
  | 'angled-down'
  | 'relaxed'
  | 'asymmetric-raised'
  | 'arched'
  | 'low-heavy';

export type MouthShape =
  | 'flat'
  | 'smile'
  | 'frown'
  | 'open-smile'
  | 'open-oval'
  | 'open-small'
  | 'clenched'
  | 'smirk'
  | 'yawn'
  | 'line-tense'
  | 'small-o'
  | 'slack-open';

export type HeadTilt = 'up' | 'down' | 'level' | 'left' | 'right' | 'back' | 'forward' | 'slump';

export interface FacialExpressionSpec {
  key: ProtoKey;
  state: string;
  trigger: string;
  eyes: EyeShape;
  brows: BrowShape;
  mouth: MouthShape;
  tilt: HeadTilt;
  emoteIcon: string;
}

export const FACIAL_EXPRESSIONS: Record<ProtoKey, FacialExpressionSpec> = {
  A: { key: 'A', state: 'Alert',       trigger: 'safety < 40% or threat spotted',         eyes: 'wide',             brows: 'raised',            mouth: 'flat',       tilt: 'up',      emoteIcon: 'exclamation mark' },
  B: { key: 'B', state: 'Bonded',      trigger: 'social > 80% after shared action',       eyes: 'closed-happy',     brows: 'relaxed',           mouth: 'smile',      tilt: 'right',   emoteIcon: 'two linked dots' },
  C: { key: 'C', state: 'Curious',     trigger: 'curiosity > 60%, unexplored tile near',  eyes: 'wide',             brows: 'asymmetric-raised', mouth: 'open-small', tilt: 'left',    emoteIcon: 'question mark' },
  D: { key: 'D', state: 'Desperate',   trigger: 'hunger > 85%',                           eyes: 'droopy',           brows: 'furrowed',          mouth: 'frown',      tilt: 'down',    emoteIcon: 'empty bowl' },
  E: { key: 'E', state: 'Excited',     trigger: 'resource found + curiosity high',        eyes: 'wide',             brows: 'raised',            mouth: 'open-smile', tilt: 'up',      emoteIcon: 'burst star' },
  F: { key: 'F', state: 'Fearful',     trigger: 'safety < 20% + threat near',             eyes: 'wide-small-pupil', brows: 'raised',            mouth: 'open-oval',  tilt: 'back',    emoteIcon: 'double exclamation' },
  G: { key: 'G', state: 'Grieving',    trigger: 'ally distressed',                        eyes: 'closed',           brows: 'angled-down',       mouth: 'frown',      tilt: 'down',    emoteIcon: 'single teardrop' },
  H: { key: 'H', state: 'Hungry',      trigger: 'hunger 62–85%',                          eyes: 'half',             brows: 'flat',              mouth: 'frown',      tilt: 'down',    emoteIcon: 'small bowl' },
  I: { key: 'I', state: 'Idle',        trigger: 'all needs balanced, no active task',     eyes: 'half',             brows: 'flat',              mouth: 'flat',       tilt: 'level',   emoteIcon: 'dash' },
  J: { key: 'J', state: 'Joyful',      trigger: 'social + curiosity both high',           eyes: 'closed-happy',     brows: 'relaxed',           mouth: 'open-smile', tilt: 'right',   emoteIcon: 'small burst' },
  K: { key: 'K', state: 'Keen',        trigger: 'executing committed gather/tend task',   eyes: 'narrow',           brows: 'flat',              mouth: 'clenched',   tilt: 'forward', emoteIcon: 'target dot' },
  L: { key: 'L', state: 'Lonely',      trigger: 'social < 20%',                           eyes: 'droopy',           brows: 'angled-down',       mouth: 'frown',      tilt: 'down',    emoteIcon: 'single lone dot' },
  M: { key: 'M', state: 'Mischievous', trigger: 'playful social interaction',             eyes: 'narrow',           brows: 'asymmetric-raised', mouth: 'smirk',      tilt: 'left',    emoteIcon: 'wink mark' },
  N: { key: 'N', state: 'Nervous',     trigger: 'safety 20–40%, no direct threat',        eyes: 'asymmetric',       brows: 'furrowed',          mouth: 'line-tense', tilt: 'right',   emoteIcon: 'wavy line' },
  O: { key: 'O', state: 'Observant',   trigger: 'scanning for resources/peers',           eyes: 'scanning',         brows: 'flat',              mouth: 'flat',       tilt: 'left',    emoteIcon: 'eye icon' },
  P: { key: 'P', state: 'Protective',  trigger: 'ally under nearby threat',               eyes: 'narrow',           brows: 'angled-down',       mouth: 'clenched',   tilt: 'forward', emoteIcon: 'shield mark' },
  Q: { key: 'Q', state: 'Quiet',       trigger: 'resting, energy regenerating',           eyes: 'closed',           brows: 'relaxed',           mouth: 'flat',       tilt: 'right',   emoteIcon: 'letter z' },
  R: { key: 'R', state: 'Resolute',    trigger: 'decision committed',                     eyes: 'narrow',           brows: 'flat',              mouth: 'line-tense', tilt: 'level',   emoteIcon: 'arrow dot' },
  S: { key: 'S', state: 'Startled',    trigger: 'sudden nearby event',                    eyes: 'wide',             brows: 'arched',            mouth: 'small-o',    tilt: 'back',    emoteIcon: 'burst asterisk' },
  T: { key: 'T', state: 'Tired',       trigger: 'energy < 25%',                           eyes: 'droopy',           brows: 'low-heavy',         mouth: 'yawn',       tilt: 'down',    emoteIcon: 'droopy z' },
  U: { key: 'U', state: 'Uneasy',      trigger: 'entering unfamiliar area',               eyes: 'asymmetric',       brows: 'furrowed',          mouth: 'line-tense', tilt: 'back',    emoteIcon: 'wavy question' },
  V: { key: 'V', state: 'Vigilant',    trigger: 'guarding territory/campfire',            eyes: 'wide',             brows: 'angled-down',       mouth: 'line-tense', tilt: 'up',      emoteIcon: 'small exclamation' },
  W: { key: 'W', state: 'Warm',        trigger: 'greeting or warming by fire',            eyes: 'closed-happy',     brows: 'relaxed',           mouth: 'open-smile', tilt: 'forward', emoteIcon: 'wave line' },
  X: { key: 'X', state: 'eXhausted',   trigger: 'energy < 10%',                           eyes: 'closed',           brows: 'low-heavy',         mouth: 'slack-open', tilt: 'slump',   emoteIcon: 'flat z' },
  Y: { key: 'Y', state: 'Yearning',    trigger: 'visible resource the agent still needs', eyes: 'wide',             brows: 'raised',            mouth: 'open-small', tilt: 'forward', emoteIcon: 'reaching diamond' },
  Z: { key: 'Z', state: 'Zealous',     trigger: 'energy + curiosity both high, exploring',eyes: 'wide',             brows: 'raised',            mouth: 'open-smile', tilt: 'up',      emoteIcon: 'spark burst' },
};

export function digitVisualCue(digit: ProtoDigit): {
  gesture: string;
  pips: number;
  overflowHand: boolean;
} {
  const n = Number(digit);
  return {
    gesture: PROTO_DIGITS[digit].gesture,
    pips: Math.min(n, 5),
    overflowHand: n > 5,
  };
}

export interface AgentDecision {
  action: ProtoKey;
  resource?: ProtoKey;
  quantity?: ProtoDigit;
  expression: ProtoKey;
  addressing?: ProtoKey;
}

export function resolveDecision(decision: AgentDecision): {
  utterance: AgentUtterance | null;
  expression: FacialExpressionSpec;
} {
  const expression = FACIAL_EXPRESSIONS[decision.expression];
  const utterance =
    decision.resource && decision.quantity
      ? buildUtterance(decision.action, decision.resource, decision.quantity, decision.addressing)
      : null;
  return { utterance, expression };
}
