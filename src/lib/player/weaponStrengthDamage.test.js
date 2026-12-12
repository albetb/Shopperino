import Player from './player';
import { calculateWeaponDamage, getItemByRef } from '../utils';
import { parseDamage } from '../attackRoll';

const weapon = (slug) => getItemByRef(`items/Weapon/${slug}`).raw;
function withStr(str) {
  const p = new Player();
  p.setRace('Human');
  p.setClass('Fighter');
  p.setLevel(1);
  p.setAbilityBase('str', str);
  return p;
}
const dmg = (p, slug, extra = {}) => calculateWeaponDamage(p, { weaponItem: weapon(slug), ...extra });

test('melee adds Strength, two hands add half again', () => {
  const p = withStr(16);
  expect(dmg(p, 'longsword')).toBe('1d8+3');
  expect(dmg(p, 'greatsword', { isTwoHanded: true })).toBe('2d6+4');
});

test('a Strength penalty is never multiplied in two hands', () => {
  const p = withStr(8);
  expect(dmg(p, 'greatsword', { isTwoHanded: true })).toBe('2d6-1');
});

test('thrown weapons and slings add Strength', () => {
  const p = withStr(16);
  expect(dmg(p, 'javelin')).toBe('1d6+3');
  expect(dmg(p, 'sling')).toMatch(/\+3$/);
  expect(dmg(p, 'dart')).toMatch(/\+3$/);
});

test('a plain bow takes only a penalty, a crossbow nothing', () => {
  expect(dmg(withStr(16), 'longbow')).toBe('1d8');
  expect(dmg(withStr(8), 'longbow')).toBe('1d8-1');
  expect(dmg(withStr(8), 'light-crossbow')).toBe('1d8');
});

test('the breakdown names the same Strength the damage adds', () => {
  const p = withStr(16);
  const rows = p.getWeaponDamageContributions({ weaponItem: weapon('javelin') });
  expect(rows.find((r) => r.source === 'ability')?.value).toBe(3);
});

test('a double weapon keeps its bonus when rolled', () => {
  const p = withStr(16);
  const text = dmg(p, 'quarterstaff', { isTwoHanded: true });
  expect(text).toBe('1d6/1d6+4');
  expect(parseDamage(text)).toEqual({ count: 1, sides: 6, bonus: 4 });
});
