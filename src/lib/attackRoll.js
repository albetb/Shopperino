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
 * bonus. A double weapon's "1d8/1d8" reads its first head. Null when there is
 * no die expression at all.
 *
 * @returns {{count: number, sides: number, bonus: number} | null}
 */
export function parseDamage(text) {
  const head = String(text ?? '').split('/')[0].replace(/\s+/g, '');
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
    return { d20, total, natural20, natural1, threat: false, confirm: null, damage: null, critical: null };
  }

  const low = attack?.threatLow;
  const threat = low != null && d20 >= Number(low);
  const dmg = parseDamage(attack?.damage) ?? { count: 0, sides: 0, bonus: 0 };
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

  return { d20, total, natural20, natural1, threat, confirm, damage, critical };
}
