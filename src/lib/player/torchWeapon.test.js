import Player from './player';
import { getEquipType } from '../equipType';
import { calculateWeaponDamage, calculateWeaponAttackBonus, getItemByRef } from '../utils';

/* A torch in combat is "a one-handed improvised weapon that deals bludgeoning
   damage equal to that of a gauntlet of its size, plus 1 point of fire". */
test('a torch goes in one hand and fights as an improvised weapon', () => {
  expect(getEquipType({ ItemType: 'Good', Link: 'items/Good/torch' })).toBe('one-hand');
  expect(getEquipType({ ItemType: 'Good', Link: 'items/Good/rope-hempen' })).not.toBe('one-hand');

  const p = new Player();
  p.setRace('Human');
  p.setClass('Fighter');
  p.setLevel(1);
  p.setAbilityBase('str', 14);
  const entry = { name: 'Torch', link: 'items/Good/torch' };
  p.equipItem('rh1', entry);
  const weapon = p.getHandWeapon('rh1');
  expect(weapon).toBeTruthy();
  expect(calculateWeaponDamage(p, weapon)).toBe('1d3+2');
  /* Improvised: −4, whatever the class's proficiencies. */
  expect(p.isProficientWithWeapon(getItemByRef('items/Good/torch').raw)).toBe(false);
  expect(calculateWeaponAttackBonus(p, weapon)).toBe(1 + 2 - 4);
  expect(p.getWeaponExtraDamage(entry)).toEqual([
    expect.objectContaining({ when: 'hit', flat: 1, damageType: 'Fire' }),
  ]);
});

/* An everburning torch is the same torch with *continual flame* on it, and
   that flame gives no heat: the same club in the hand, without the 1 fire. */
test('an everburning torch fights like a torch, without the fire', () => {
  expect(getEquipType({ ItemType: 'Good', Link: 'items/Good/everburning-torch' })).toBe('one-hand');
  const p = new Player();
  p.setRace('Human');
  p.setClass('Fighter');
  p.setLevel(1);
  p.setAbilityBase('str', 14);
  const entry = { name: 'Everburning torch', link: 'items/Good/everburning-torch' };
  p.equipItem('rh1', entry);
  const weapon = p.getHandWeapon('rh1');
  expect(calculateWeaponDamage(p, weapon)).toBe('1d3+2');
  expect(calculateWeaponAttackBonus(p, weapon)).toBe(1 + 2 - 4);
  expect(p.getWeaponExtraDamage(entry)).toEqual([]);
});

test("a flaming weapon's 1d6 fire comes with it", () => {
  const p = new Player();
  const flaming = { name: 'Longsword', link: 'items/Weapon/longsword', effectIds: [] };
  const tables = require('../loadFile').loadFile('tables');
  const id = tables['Magic Melee Weapon'].find((e) => e.Name === 'Flaming').id;
  expect(p.getWeaponExtraDamage({ ...flaming, effectIds: [id] })).toEqual([
    expect.objectContaining({ label: 'Flaming', when: 'hit', count: 1, sides: 6 }),
  ]);
});
