import Player from './player';

/* An edit made on one side — the bag row or the slot — used to leave the other
   behind: the sword in hand kept its old bonus, and once the two stopped
   matching, dropping the row no longer unequipped it. */

function armed() {
  const p = new Player();
  p.addInventoryItem('Longsword', 'Weapon', 1, 'items/Weapon/longsword');
  p.equipItem('rh1', { name: 'Longsword', link: 'items/Weapon/longsword' });
  return p;
}

test('making the bag row +1 makes the sword in hand +1 too', () => {
  const p = armed();
  p.setInventoryItemMagic(0, { bonus: 1 });
  expect(p.getEquipment().rh1.bonus).toBe(1);
  p.removeInventoryItem('Longsword', 'Weapon', 1, { link: 'items/Weapon/longsword', bonus: 1 });
  expect(p.getEquipment().rh1).toBeFalsy();
});

test('editing the slot reaches the bag row, and both hands of a two-handed grip', () => {
  const p = new Player();
  p.addInventoryItem('Greatsword', 'Weapon', 1, 'items/Weapon/greatsword');
  p.equipItem('lh1', { name: 'Greatsword', link: 'items/Weapon/greatsword', twoHanded: true });
  p.equipItem('rh1', { name: 'Greatsword', link: 'items/Weapon/greatsword', twoHanded: true });
  p.setEquipmentSlotMagic('rh1', { bonus: 2 });
  expect(p.getInventory()[0].bonus).toBe(2);
  expect(p.getEquipment().lh1.bonus).toBe(2);
  expect(p.getEquipment().rh1.bonus).toBe(2);
});

test('renaming through overrides keeps the two together', () => {
  const p = armed();
  p.setInventoryItemOverrides(0, { Name: 'Oathkeeper' });
  expect(p.getEquipment().rh1.overrides).toEqual({ Name: 'Oathkeeper' });
  p.setEquipmentSlotOverrides('rh1', { Name: 'Dawn' });
  expect(p.getInventory()[0].overrides).toEqual({ Name: 'Dawn' });
});

test('another sword in the bag is left alone', () => {
  const p = armed();
  p.addInventoryItem('Longsword', 'Weapon', 1, 'items/Weapon/longsword', { bonus: 3 });
  p.setInventoryItemMagic(1, { bonus: 4 });
  expect(p.getEquipment().rh1.bonus).toBeFalsy();
});
