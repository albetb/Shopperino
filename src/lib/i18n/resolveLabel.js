import { t, tx, tName, knownNames } from './index';
import { spellName } from './spellText';

/**
 * A breakdown label, in the reading language.
 *
 * The stat breakdown is built in the model, and the model must not read the
 * current language — a Player that answers differently depending on a global
 * is a Player whose numbers cannot be tested. So it composes labels as *data*
 * (see `named` and `asLabel` in lib/player/contributions.js) and this turns
 * that data into a sentence, at render, in the component layer.
 *
 * Three shapes, matching the three the model may emit:
 *
 *   'base score'                       →  t('base score')
 *   named('classes', 'Fighter')        →  tName('classes', 'Fighter')
 *   ['{0} base save', named('classes', 'Fighter')]
 *                                      →  tx('{0} base save', 'Guerriero')
 *
 * Why a template rather than the finished English string: "Fighter base save"
 * is not a key a pack could hold — there is one per class, and per size, and
 * per race — whereas `'{0} base save'` is one key, and Italian is free to put
 * the halves in the other order (*base da Guerriero*).
 *
 * A number inside a template is left alone; a plain string is translated,
 * because that is the shape the fixed words of a sentence arrive in.
 */
function part(value) {
  if (value && typeof value === 'object' && typeof value.domain === 'string') {
    return tName(value.domain, value.en);
  }
  if (typeof value !== 'string') return value;
  const said = t(value);
  return said !== value ? said : effectSourceName(value);
}

/* A worn item or a potion labels its own row with the name it goes by --
   "Belt of giant Strength +4", "Cure light wounds" -- and that name is in the
   names pack rather than the UI pack. A potion writes the spell in sentence
   case where spells.json capitalises every word, so the spell is also matched
   ignoring case and apostrophe style. */
const fold = (s) => s.toLowerCase().replace(/[’]/g, "'");
let spellsByFold = null;

function effectSourceName(text) {
  const item = tName('items', text);
  if (item !== text) return item;
  const spell = spellName(text);
  if (spell !== text) return spell;
  if (!spellsByFold) {
    spellsByFold = new Map(knownNames('spells').map((en) => [fold(en), en]));
  }
  /* Only a translation counts: English answering with the catalogue's own
     capitals would rewrite the label the model chose. */
  const spellByKey = (key) => {
    const named = key ? tName('spells', key) : key;
    return named && named !== key ? named : null;
  };
  const folded = spellByKey(spellsByFold.get(fold(text)));
  if (folded) return folded;
  /* The label and the catalogue word the same name two ways: "Ioun stone
     (orange)" is "Ioun stone, orange" in items.json, and "Greater magic fang"
     is "Magic Fang, Greater" in spells.json. */
  const paren = /^(.+?) \((.+)\)$/.exec(text);
  if (paren) {
    const listed = `${paren[1]}, ${paren[2]}`;
    const hit = tName('items', listed);
    if (hit !== listed) return hit;
  }
  const rank = /^(Greater|Lesser|Mass) (.+)$/.exec(text);
  if (rank) {
    const listed = spellByKey(spellsByFold.get(fold(`${rank[2]}, ${rank[1]}`)));
    if (listed) return listed;
  }
  return text;
}

export default function resolveLabel(label) {
  if (Array.isArray(label)) {
    const [template, ...values] = label;
    return tx(String(template ?? ''), ...values.map(part));
  }
  return part(label);
}
