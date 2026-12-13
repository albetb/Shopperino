/**
 * The extra damage a weapon's special abilities add — the flaming sword's
 * 1d6 fire — as the attack roller wants it.
 *
 * Read off the effect descriptions in tables.json ("Magic Melee Weapon" and
 * "Magic Ranged Weapon"); the numbers are restated here because the prose is
 * the only place they live, and a parser over English sentences would be the
 * wrong place to keep a rule. Keyed by the effect's English `Name`.
 *
 * Every entry has a `when`:
 * - 'hit'         rolled on every hit, added to the damage, never multiplied
 *                 (combat.md: energy dice are not multiplied on a critical);
 * - 'crit'        rolled only on a critical, `perMultiplier` dice for each
 *                 step past ×1 (a burst weapon: 1d10 at ×2, 2d10 at ×3,
 *                 3d10 at ×4);
 * - 'conditional' rolled on a hit and shown apart, because whether it applies
 *                 depends on the target (holy: only against evil).
 *
 * `note` is an English key the component translates.
 */
const HIT = (count, sides, damageType, note) => ({ when: 'hit', count, sides, damageType, note });
const VS = (count, sides, note) => ({ when: 'conditional', count, sides, note });
const BURST = (sides, damageType) => ({ when: 'crit', perMultiplier: 1, sides, damageType });

const BY_EFFECT = {
  Flaming: [HIT(1, 6, 'Fire')],
  Frost: [HIT(1, 6, 'Cold')],
  Shock: [HIT(1, 6, 'Electricity')],
  Merciful: [HIT(1, 6, '', 'All damage this weapon deals is nonlethal.')],
  Vicious: [HIT(2, 6, '', 'The wielder takes 1d6 damage as well.')],
  /* A burst weapon is also a flaming (frost, shock) one: the 1d6 on every hit
     plus the burst on a critical. */
  'Flaming burst': [HIT(1, 6, 'Fire'), BURST(10, 'Fire')],
  'Icy burst': [HIT(1, 6, 'Cold'), BURST(10, 'Cold')],
  'Shocking burst': [HIT(1, 6, 'Electricity'), BURST(10, 'Electricity')],
  Thundering: [BURST(8, 'Sonic')],
  Bane: [VS(2, 6, "Only against the bane's designated foe.")],
  Holy: [VS(2, 6, 'Only against evil creatures.')],
  Unholy: [VS(2, 6, 'Only against good creatures.')],
  Anarchic: [VS(2, 6, 'Only against lawful creatures.')],
  Axiomatic: [VS(2, 6, 'Only against chaotic creatures.')],
};

/* Ordinary items that do a little extra when swung: the torch's 1 fire. */
const BY_LINK = {
  'items/Good/torch': [{ when: 'hit', count: 0, sides: 0, flat: 1, damageType: 'Fire' }],
};

/**
 * The extra-damage entries for one weapon.
 *
 * @param {{Name: string}[]} effects the weapon's resolved effects (getEffectById)
 * @param {string} [link] the weapon's own link, for items like the torch
 * @returns {Array<{key: string, label: string, when: string, count: number,
 *   sides: number, flat?: number, perMultiplier?: number, damageType?: string,
 *   note?: string}>} `label` is the English effect name, for tName('itemEffects').
 */
export function getWeaponExtraDamage(effects = [], link = '') {
  const out = [];
  (Array.isArray(effects) ? effects : []).forEach((effect) => {
    const name = effect?.Name ?? effect?.name;
    (BY_EFFECT[name] ?? []).forEach((entry, i) => {
      out.push({ key: `${name}:${i}`, label: name, ...entry });
    });
  });
  (BY_LINK[link] ?? []).forEach((entry, i) => {
    out.push({ key: `${link}:${i}`, label: '', ...entry });
  });
  return out;
}
