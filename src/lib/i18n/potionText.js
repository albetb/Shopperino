import { t } from './index';
import { itemName } from '../item/displayItemName';
import { loadFile } from '../loadFile';

/**
 * A carried potion, in the reading language.
 *
 * The model's potion entry is English throughout -- its `name` is the item's
 * identity, and its `description` is the spell's short description, read from
 * the English spells.json -- so it is translated here, on the way out.
 */

/** "Potion of Cure light wounds" -> "Pozione di cura ferite leggere". */
export const potionName = (potion) => itemName(potion?.name ?? '');

/**
 * What the potion does. The spell's own short description, as loadFile hands
 * it in the reading language; the five potion-shaped wondrous items have no
 * spell behind them and carry a line of their own, keyed in the UI pack.
 */
export function potionDescription(potion) {
  if (!potion) return '';
  const spell = potion.spellName
    ? loadFile('spells').find?.((s) => s.Name === potion.spellName)
    : null;
  const short = String(spell?.['Short Description'] ?? '').trim();
  if (short) return short;
  return potion.description ? t(potion.description) : '';
}
