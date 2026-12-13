/**
 * One attack, rolled: the d20 to hit, the damage, and on a threat the
 * confirmation roll and the critical damage (combat.md "Critical hits").
 *
 * - A natural 1 always misses: no damage is rolled.
 * - A natural 20 always hits, and is a threat for any weapon that can crit.
 * - A roll inside the threat range is a threat. The app does not know the
 *   target's AC, so it rolls the confirmation and shows both damages; the
 *   table decides whether the confirmation hit. A natural 20 on it always
 *   confirms and a natural 1 never does.
 * - Critical damage rolls the weapon's damage — dice and bonus — `multiplier`
 *   times and adds them up, as the rules say, rather than doubling one roll.
 * - Damage is never less than 1 per roll.
 *
 * Built on `rollDie` (Math.random), not the seeded prng: a repeatable attack
 * would be a bug. `die` can be passed in so tests can choose the faces.
 */
import { rollDie } from './dice';

/**
 * Read a damage string the sheet shows ("1d8+3", "2d6-1", "1d3") into dice and
 * bonus. A double weapon's "1d8/1d6+3" reads its first head, with the bonus. Null when there is
 * no die expression at all.
 *
 * @returns {{count: number, sides: number, bonus: number} | null}
 */
export function parseDamage(text) {
  /* A double weapon reads "1d8/1d6+3": the bonus sits after the last head
     but belongs to both, so it is taken off the end before the head is cut. */
  const raw = String(text ?? '').replace(/\s+/g, '');
  const tail = raw.match(/([+-]\d+)$/);
  const heads = tail && raw.includes('d') ? raw.slice(0, -tail[1].length) : raw;
  const head = `${heads.split('/')[0]}${tail && raw.includes('d') ? tail[1] : ''}`;
  const match = head.match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if (!match) {
    const flat = head.match(/^[+-]?\d+$/);
    return flat ? { count: 0, sides: 0, bonus: Number(flat[0]) } : null;
  }
  return {
    count: Math.max(1, Number(match[1]) || 1),
    sides: Number(match[2]),
    bonus: Number(match[3]) || 0,
  };
}

/** The number in a multiplier written "x2", "×3" or "3". Defaults to 2. */
export function parseMultiplier(text) {
  const n = parseInt(String(text ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n >= 2 ? n : 2;
}

/** One roll of a parsed damage expression: `{ rolls, bonus, total }`, at least 1. */
function rollDamageOnce(dmg, die) {
  const rolls = Array.from({ length: dmg.count }, () => die(dmg.sides));
  const raw = rolls.reduce((sum, n) => sum + n, 0) + dmg.bonus;
  return { rolls, bonus: dmg.bonus, total: Math.max(1, raw) };
}

/**
 * @param {object} attack
 * @param {number} attack.bonus      the attack bonus the row shows
 * @param {string} attack.damage     the damage string the row shows
 * @param {number|null} attack.threatLow lowest natural roll that threatens
 *   (20 for most weapons); null for a weapon that cannot crit
 * @param {number} [attack.multiplier=2]
 * @param {number} [attack.damageBonus] added to the damage string's bonus
 * @param {Array<object>} [attack.extraDice] damage that rides on a hit and is
 *   never multiplied — see `rollExtra`. Rolled whenever damage is, skipped on
 *   a natural 1; a 'crit' entry only on a threat.
 * @param {function(number): number} [die] a die roller, for tests
 * @returns {{
 *   d20: number, total: number, natural20: boolean, natural1: boolean,
 *   threat: boolean,
 *   confirm: {d20: number, total: number, auto: 'hit'|'miss'|null} | null,
 *   damage: {rolls: number[], bonus: number, total: number} | null,
 *   critical: {multiplier: number, parts: object[], total: number} | null,
 * }}
 */
export function rollAttack(attack, die = rollDie) {
  const bonus = Number(attack?.bonus) || 0;
  const d20 = die(20);
  const natural20 = d20 === 20;
  const natural1 = d20 === 1;
  const total = d20 + bonus;

  if (natural1) {
    return { d20, total, natural20, natural1, threat: false, confirm: null, damage: null, critical: null, extras: [] };
  }

  const low = attack?.threatLow;
  const threat = low != null && d20 >= Number(low);
  const parsed = parseDamage(attack?.damage) ?? { count: 0, sides: 0, bonus: 0 };
  /* A bonus the row's damage string does not hold yet — a declared smite. It
     is a bonus, not a die, so a critical multiplies it like the rest. */
  const dmg = { ...parsed, bonus: parsed.bonus + (Number(attack?.damageBonus) || 0) };
  const damage = rollDamageOnce(dmg, die);

  let confirm = null;
  let critical = null;
  if (threat) {
    const c = die(20);
    confirm = { d20: c, total: c + bonus, auto: c === 20 ? 'hit' : (c === 1 ? 'miss' : null) };
    const multiplier = Math.max(2, Number(attack?.multiplier) || 2);
    /* The first roll is the normal damage itself: a confirmed critical adds
       the remaining multiplier − 1 rolls on top of it. */
    const parts = [damage, ...Array.from({ length: multiplier - 1 }, () => rollDamageOnce(dmg, die))];
    critical = { multiplier, parts, total: parts.reduce((sum, p) => sum + p.total, 0) };
  }

  /* Extra dice are added once, critical or not (combat.md "Multiplying
     damage": energy dice and sneak attack are never multiplied). A burst
     weapon's are the exception — they exist only on a critical. */
  const multiplier = critical?.multiplier ?? 2;
  const extras = (Array.isArray(attack?.extraDice) ? attack.extraDice : [])
    .filter((x) => x && (x.when !== 'crit' || threat))
    .map((x) => rollExtra(x, die, multiplier))
    .filter(Boolean);

  return { d20, total, natural20, natural1, threat, confirm, damage, critical, extras };
}

/**
 * Roll one extra-damage entry: `{ key, when, count, sides, flat?,
 * perMultiplier? }` → the entry with `rolls`, `count` as rolled and `total`.
 *
 * - `when`: 'hit' adds to the damage, 'crit' only to a critical, and
 *   'conditional' is shown apart (sneak attack, holy) — the default.
 * - `perMultiplier`: dice for each step past ×1 (a burst weapon's 1d10 at ×2,
 *   2d10 at ×3).
 * - `flat`: a fixed amount with no dice (the torch's 1 fire).
 *
 * @returns {object|null} null for an entry with nothing to roll
 */
export function rollExtra(extra, die = rollDie, multiplier = 2) {
  const sides = Number(extra?.sides) || 0;
  const count = extra?.perMultiplier
    ? Number(extra.perMultiplier) * Math.max(1, multiplier - 1)
    : Number(extra?.count) || 0;
  const flat = Number(extra?.flat) || 0;
  if ((count <= 0 || sides <= 0) && !flat) return null;
  const rolls = count > 0 && sides > 0 ? Array.from({ length: count }, () => die(sides)) : [];
  return {
    ...extra,
    when: extra.when || 'conditional',
    count,
    sides,
    rolls,
    total: rolls.reduce((a, b) => a + b, 0) + flat,
  };
}
