import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { t, tName } from '../../lib/i18n';
import { loadFile, isMobile } from '../../lib/utils';
import SpellLink from '../common/spell_link';
import { getFeatureSpell } from '../../lib/player/featureSpells';
import { spellName } from '../../lib/i18n/spellText';
import { getClassData } from '../../lib/player';
import { onSetCharacterClass } from '../../store/thunks/playerSheetThunks';
import { setIsPlayerSheetSidebarCollapsed } from '../../store/slices/playerSheetSlice';
import StatBar from './stat_bar';
import { useUnits } from '../hooks/useUnits';
import '../../style/menu_cards.css';
import '../../style/class_feature_pills.css';

const WEAPON_LOW = ['Bard', 'Druid', 'Monk', 'Rogue', 'Wizard'];
const WEAPON_MID = ['Cleric', 'Sorcerer'];
const WEAPON_HIGH = ['Barbarian', 'Fighter', 'Paladin', 'Ranger'];

const SPELLS_LOW = ['Paladin', 'Ranger'];
const SPELLS_MID = ['Bard'];
const SPELLS_HIGH = ['Wizard', 'Sorcerer', 'Cleric', 'Druid'];

function getLifeBar(hitDice) {
  const map = { d4: 1, d6: 2, d8: 3, d10: 4, d12: 5 };
  const filled = map[hitDice] ?? 0;
  return { filled, max: 5, value: hitDice || '—' };
}

function getAttackBar(baseAttack) {
  const map = { 'x1/2': 1, 'x3/4': 2, 'x1': 3 };
  const filled = map[baseAttack] ?? 0;
  return { filled, max: 3, value: baseAttack || '—' };
}

function getWeaponBar(className) {
  let filled = 1;
  let value = t('Low');
  if (WEAPON_HIGH.includes(className)) {
    filled = 3;
    value = t('High');
  } else if (WEAPON_MID.includes(className)) {
    filled = 2;
    value = t('Mid');
  } else if (WEAPON_LOW.includes(className)) {
    filled = 1;
    value = t('Low');
  }
  return { filled, max: 3, value };
}

function getArmorBar(armorProficiency) {
  const map = { no: 0, light: 1, medium: 2, heavy: 3 };
  const filled = map[armorProficiency] ?? 0;
  const labels = { no: t('No'), light: t('Light'), medium: t('Medium'), heavy: t('Heavy') };
  return { filled, max: 3, value: labels[armorProficiency] || armorProficiency || '—' };
}

function getSaveBar(save) {
  const filled = save === 'high' ? 2 : 1;
  return { filled, max: 2, value: save === 'high' ? t('High') : t('Low') };
}

function getAbilitiesBar(skillPointsPerLevel) {
  const map = { 2: 1, 4: 2, 6: 3, 8: 4 };
  const filled = map[skillPointsPerLevel] ?? 0;
  return { filled, max: 4, value: String(skillPointsPerLevel ?? '—') };
}

function getSpellsBar(className, hasSpells) {
  if (!hasSpells) return { filled: 0, max: 3, value: t('No') };
  if (SPELLS_HIGH.includes(className)) return { filled: 3, max: 3, value: t('High') };
  if (SPELLS_MID.includes(className)) return { filled: 2, max: 3, value: t('Mid') };
  if (SPELLS_LOW.includes(className)) return { filled: 1, max: 3, value: t('Low') };
  return { filled: 0, max: 3, value: t('No') };
}

function getClassStats(className, data) {
  if (!data) return null;
  return {
    life: getLifeBar(data.hitDice),
    attack: getAttackBar(data.baseAttack),
    weapon: getWeaponBar(className),
    armor: getArmorBar(data.armorProficiency),
    fort: getSaveBar(data.fortSave),
    reflex: getSaveBar(data.reflexSave),
    will: getSaveBar(data.willSave),
    abilities: getAbilitiesBar(data.skillPointsPerLevel),
    spells: getSpellsBar(className, data.hasSpells),
  };
}

/* `convert` is the reader's unit conversion (useUnits().text): the prose is
   written in feet, and a plain function cannot read the setting itself. */
function renderFeature(text, index, convert = (value) => value) {
  const trimmed = convert((text || '').trim());
  if (!trimmed) return null;
  const colonIndex = trimmed.indexOf(':');
  const hasLabel = colonIndex > 0;
  const label = hasLabel ? trimmed.slice(0, colonIndex + 1) : '';
  const rest = hasLabel ? trimmed.slice(colonIndex + 1).trim() : trimmed;
  return (
    <p key={index} className="text-left player-sheet-class-feature">
      {label && <strong>{label}</strong>}
      {label ? ' ' : ''}
      {rest}
    </p>
  );
}

/**
 * Split a `shortClassFeatures` string into its parts.
 *
 * Entries look like `[4] Uncanny Dodge (Ex): retain Dex to AC…`, where the
 * leading marker is the level the feature is gained. Later `[N]` markers inside
 * the text are scaling steps, not gain levels, so only the leading one counts.
 * A dozen entries carry no marker at all — ex-class rules, codes of conduct,
 * bonus languages — and those apply at every level.
 *
 * @returns {{level: number|null, name: string, description: string}|null}
 *   level is null when the feature is not level-gated.
 */
export function parseClassFeature(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  const marker = trimmed.match(/^\[(\d+)\]\s*/);
  const body = marker ? trimmed.slice(marker[0].length) : trimmed;
  const colonIndex = body.indexOf(':');
  return {
    level: marker ? Number(marker[1]) : null,
    name: colonIndex > 0 ? body.slice(0, colonIndex).trim() : body,
    description: colonIndex > 0 ? body.slice(colonIndex + 1).trim() : '',
  };
}

/**
 * Find the long-form prose for a parsed feature, matched on its label. Falls
 * back to the short description when the long list has no counterpart.
 */
export function findFullFeatureText(feature, longFeatures) {
  if (!feature) return '';
  const label = feature.name.toLowerCase();
  const match = (longFeatures ?? []).find((f) => {
    const body = String(f).trim();
    const colonIndex = body.indexOf(':');
    if (colonIndex <= 0) return false;
    return body.slice(0, colonIndex).trim().toLowerCase() === label;
  });
  if (!match) return feature.description;
  const colonIndex = String(match).indexOf(':');
  return String(match).slice(colonIndex + 1).trim();
}

/**
 * Class features as compact, level-aware pills.
 *
 * A feature the character has reached reads as gained; one still ahead of them
 * stays on the list, dimmed and tagged with the level it arrives at, so the
 * page doubles as a preview of what levelling up buys. Clicking a pill opens
 * the full description underneath it.
 */
export function ClassFeaturePills({ features, longFeatures, level }) {
  const u = useUnits();
  const [openIndex, setOpenIndex] = useState(null);
  const parsed = (features ?? []).map(parseClassFeature).filter(Boolean);
  if (parsed.length === 0) return null;

  return (
    <ul className="class-feature-pills">
      {parsed.map((feature, index) => {
        const gained = feature.level === null || level >= feature.level;
        const open = openIndex === index;
        return (
          <li key={`${feature.name}-${index}`} className="class-feature-pill-item">
            <button
              type="button"
              className={['class-feature-pill', gained ? 'is-gained' : 'is-pending', open && 'is-open']
                .filter(Boolean).join(' ')}
              aria-expanded={open}
              title={u.text(feature.description)}
              onClick={() => setOpenIndex(open ? null : index)}
            >
              {feature.level !== null && (
                <span className="class-feature-pill-level">{feature.level}</span>
              )}
              <span className="class-feature-pill-name">{feature.name}</span>
            </button>
            {open && (
              <p className="class-feature-pill-body">
                {u.text(findFullFeatureText(feature, longFeatures))}
                {/* Abundant step is dimension door, detect evil is the spell —
                    the ability's own text never repeats the range, duration or
                    save, so link to where they are. */}
                {getFeatureSpell(feature.name) && (
                  <span className="class-feature-pill-spell">
                    {t('Casts')}{' '}
                    <SpellLink link={getFeatureSpell(feature.name).link}>
                      {spellName(getFeatureSpell(feature.name).name)}
                    </SpellLink>
                  </span>
                )}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export { getClassStats, renderFeature };

export default function ClassCards() {
  const dispatch = useDispatch();
  const player = useSelector(state => state.playerSheet.player);
  const currentClass = player?.getClass?.() ?? '';
  const playerLevel = player?.getLevel?.() ?? 1;

  const classesData = useMemo(() => loadFile('classes') ?? {}, []);
  const classNames = useMemo(
    () => Object.keys(classesData).sort((a, b) => tName('classes', a).localeCompare(tName('classes', b))),
    [classesData]
  );

  const [collapsed, setCollapsed] = useState({});
  const toggleCard = (name) => {
    setCollapsed(prev => ({ ...prev, [name]: prev[name] === false }));
  };
  const getCollapsed = (name) => collapsed[name] !== false;

  const handleSelect = (name) => {
    dispatch(onSetCharacterClass(name));
    if (isMobile()) {
      dispatch(setIsPlayerSheetSidebarCollapsed(true));
    }
  };

  return (
    <div className="player-sheet-class-cards">
      {classNames.map(name => {
        const data = getClassData(name) ?? classesData[name];
        const stats = getClassStats(name, data);
        const isCollapsed = getCollapsed(name);
        const isCurrent = currentClass === name;
        const features = (data?.shortClassFeatures?.length ? data.shortClassFeatures : data?.classFeatures) ?? [];

        return (
          <div key={name} className={`card card-width-spellbook ${isCollapsed ? 'collapsed' : ''}`}>
            <div className="card-side-div card-expand-div" onClick={() => toggleCard(name)}>
              <h3 className="card-title">{tName('classes', name)}</h3>
              <button className="collapse-button" type="button">
                <span className="material-symbols-outlined">
                  {isCollapsed ? 'expand_more' : 'expand_less'}
                </span>
              </button>
            </div>
            {!isCollapsed && (
              <div className="card-content">
                {stats && (
                  <div className="player-sheet-class-bars">
                    <StatBar label={t('Life')} {...stats.life} />
                    <StatBar label={t('Attack')} {...stats.attack} />
                    {/* <StatBar label={t('Weapon')} {...stats.weapon} /> */}
                    <StatBar label={t('Armor')} {...stats.armor} />
                    <StatBar label={t('Abilities')} {...stats.abilities} />
                    <StatBar label={t('Spells')} {...stats.spells} />
                    <div className="player-sheet-class-bars-saves">
                      <StatBar label={t('Fortitude')} {...stats.fort} className="short" />
                      <StatBar label={t('Reflex')} {...stats.reflex} className="short" />
                      <StatBar label={t('Will')} {...stats.will} className="short" />
                    </div>
                  </div>
                )}
                {/* The same pills the privileges tab uses, so a class reads
                    the same way before and after it is chosen. No long list is
                    passed: on this page the one-line summary *is* the body —
                    the reader is comparing eleven classes, not studying one. */}
                <div className="player-sheet-class-features">
                  <ClassFeaturePills features={features} level={playerLevel} />
                </div>
                <div className="card-side-div buttons-row-center margin-top">
                  <button
                    className="modern-button small-long"
                    type="button"
                    onClick={() => handleSelect(name)}
                    disabled={isCurrent}
                  >
                    {t('Select')}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
