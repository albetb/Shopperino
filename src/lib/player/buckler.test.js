import Player from './player';
import { calculateWeaponAttackBonus } from '../utils';

/* "You can use a bow or crossbow without penalty while carrying it. You can
   also use your shield arm to … help wield a two-handed weapon, but you take
   a −1 penalty on attack rolls … and you don't get the buckler's AC bonus." */

const buckler = { name: 'Buckler', link: 'items/Shield/buckler' };
const longbow = { name: 'Longbow', link: 'items/Weapon/longbow' };
const greatsword = { name: 'Greatsword', link: 'items/Weapon/greatsword' };

function fighter() {
  const p = new Player();
  p.setRace('Human');
  p.setClass('Fighter');
  p.setLevel(1);
  return p;
}

test('a buckler stays strapped on when a bow is drawn, and keeps its AC', () => {
  const p = fighter();
  p.equipItem('lh1', buckler);
  const before = p.getShieldBonus();
  expect(before).toBe(1);
  p.equipTwoHanded(1, longbow);
  expect(p.getEquipment().lh1.link).toBe(buckler.link);
  expect(p.getEquipment().rh1.twoHanded).toBe(true);
  expect(p.getShieldBonus()).toBe(1);
  expect(p.getBucklerAttackPenalty({ itemData: p.getEquipment().rh1 })).toBe(0);
});

test('with a two-handed melee weapon: −1 to attack and no buckler AC', () => {
  const p = fighter();
  p.equipItem('lh1', buckler);
  p.equipTwoHanded(1, greatsword);
  expect(p.getShieldBonus()).toBe(0);
  const weapon = p.getHandWeapon('rh1');
  const without = fighter();
  without.equipTwoHanded(1, greatsword);
  expect(calculateWeaponAttackBonus(p, weapon))
    .toBe(calculateWeaponAttackBonus(without, without.getHandWeapon('rh1')) - 1);
});

test('strapping a buckler on beside a bow already drawn keeps the bow', () => {
  const p = fighter();
  p.equipTwoHanded(1, longbow);
  p.equipItem('lh1', buckler);
  expect(p.getEquipment().rh1?.link).toBe(longbow.link);
  expect(p.getEquipment().lh1.link).toBe(buckler.link);
});

test('any other shield is still pushed out by a two-handed weapon', () => {
  const p = fighter();
  p.equipItem('lh1', { name: 'Shield, heavy steel', link: 'items/Shield/shield-heavy-steel' });
  p.equipTwoHanded(1, greatsword);
  expect(p.getEquipment().lh1.link).toBe(greatsword.link);
});

test('letting go of a two-handed weapon empties both hands at once, buckler stays', () => {
  const p = fighter();
  p.equipTwoHanded(1, greatsword);
  p.unequipSlot('lh1');
  expect(p.getEquipment().rh1).toBeFalsy();
  p.equipItem('lh1', buckler);
  p.equipTwoHanded(1, longbow);
  p.unequipSlot('rh1');
  expect(p.getEquipment().lh1.link).toBe(buckler.link);
});
