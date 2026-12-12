import { sharedStockToDisplayItems } from './shopShare';
import { inventoryArgsFor } from './shopPurchase';
import displayItemName from '../item/displayItemName';

/* A +1 longsword bought from a scanned shop used to land in the bag named
   "Longsword +1" with bonus 1 beside it, so the sheet showed "Longsword +1 +1"
   and the Italian pack could not translate a name it never holds. */
test('a magic item bought from a shared shop is stored by its base name', () => {
  const [item] = sharedStockToDisplayItems([{ link: 'items/Weapon/longsword', Number: 1, Cost: 2315, Bonus: 1 }]);
  expect(item.BaseName).toBe('Longsword');
  const args = inventoryArgsFor(item, 1);
  expect(args.name).toBe('Longsword');
  expect(args.opts.bonus).toBe(1);
  expect(displayItemName(args.name, args.opts)).toBe('Longsword +1');
});

test("a master's hand-written row keeps its own name", () => {
  const [item] = sharedStockToDisplayItems([{ isCustom: true, Name: 'Strange idol', Number: 1, Cost: 5 }]);
  expect(inventoryArgsFor(item, 1).name).toBe('Strange idol');
});
