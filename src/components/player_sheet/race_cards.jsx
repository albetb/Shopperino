import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { isMobile } from '../../lib/utils';
import {
  getRaceNames,
  getRaceTraits,
  getRaceShortTraits,
  getRaceSummary,
  getAppliedRacialCategories,
} from '../../lib/player/racialTraits';
import { onSetCharacterRace } from '../../store/thunks/playerSheetThunks';
import { setIsPlayerSheetSidebarCollapsed } from '../../store/slices/playerSheetSlice';
import '../../style/menu_cards.css';
import { t, tx, tName } from '../../lib/i18n';
import '../../style/race_cards.css';
import { useUnits } from '../hooks/useUnits';
import { parseClassFeature } from './class_cards';

/**
 * The race picker, rendered from [races.json](../../data/races.json).
 *
 * It used to render a hand-typed `RACE_INFO` object of 74 lines living in this
 * file — a third copy of facts races.json already held twice, in its structured
 * keys and in its `traits` prose. Nothing kept the three in step, and this was
 * the copy a player actually read, so a correction to the data never reached
 * the screen. There is one source now.
 *
 * The head carries the facts the sheet computes with — ability modifiers, size,
 * speed — so the card cannot disagree with the numbers on the sheet. Below
 * that, every trait in brief (`shortTraits`) as a list, all of it on show:
 * a player wants to know everything their race does, which is not true of a
 * class's twenty levels — those stay behind the class picker's pills. The full
 * `traits` prose stays on the privileges tab. The footer names which categories the sheet
 * applies on its own, so nobody has to guess which lines are already in their
 * totals.
 */

const ABILITY_LABELS = {
  str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha',
};

const signed = (value) => `${value >= 0 ? '+' : ''}${value}`;

/** A list read as a sentence: "a, b and c".
    `and` is passed in translated -- the joining word belongs to the
    language, not to this helper. */
function asSentence(items, and) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}

function RaceCard({ name, isCurrent, onSelect }) {
  const u = useUnits();
  const [collapsed, setCollapsed] = useState(true);
  const traits = useMemo(() => getRaceTraits(name), [name]);
  const shortTraits = useMemo(() => getRaceShortTraits(name), [name]);
  const summary = useMemo(() => getRaceSummary(name), [name]);
  const applied = useMemo(() => getAppliedRacialCategories(name), [name]);

  return (
    <div className={`card card-width-spellbook ${collapsed ? 'collapsed' : ''}`}>
      <div className="card-side-div card-expand-div" onClick={() => setCollapsed((v) => !v)}>
        <h3 className="card-title">{tName('races', name)}</h3>
        {/* Readable with the card shut: what a race costs and gives in one
            line is the whole question when choosing one. */}
        <span className="race-card-glance">
          {summary.abilityModifiers.map(({ key, value }) => (
            <span
              key={key}
              className={value > 0 ? 'race-mod is-up' : 'race-mod is-down'}
            >
              {signed(value)} {t(ABILITY_LABELS[key] ?? key)}
            </span>
          ))}
        </span>
        <button type="button" className="collapse-button" aria-label={tx('Toggle {0}', tName('races', name))}>
          <span className="material-symbols-outlined">
            {collapsed ? 'expand_more' : 'expand_less'}
          </span>
        </button>
      </div>

      {!collapsed && (
        <div className="card-content">
          <div className="race-card-facts">
            {summary.size && <span className="race-fact">{tName('sizes', summary.size)}</span>}
            {summary.landSpeed > 0 && (
              <span className="race-fact">{tx('{0} speed', u.distance(summary.landSpeed))}</span>
            )}
            {summary.favoredClass && (
              <span className="race-fact">{tx('favored class: {0}', tName('classes', summary.favoredClass))}</span>
            )}
          </div>
          {shortTraits.length > 0 ? (
            /* The speed note is one of the lines when there are any. */
            <ul className="race-trait-list">
              {shortTraits.map(parseClassFeature).filter(Boolean).map((trait) => (
                <li key={trait.name}>
                  <strong>{trait.name}</strong>
                  {trait.description && <>: {u.text(trait.description)}</>}
                </li>
              ))}
            </ul>
          ) : (
            <>
              {summary.speedNote && <p className="race-card-note">{u.text(summary.speedNote)}</p>}
              {traits.map((trait) => (
                <p key={trait.name || trait.description} className="text-left">
                  {trait.name && <strong>{tName('traits', trait.name)}: </strong>}
                  {u.text(trait.description)}
                </p>
              ))}
            </>
          )}

          {applied.length > 0 && (
            <p className="race-card-applied">
              {tx('Applied to your sheet automatically: {0}.',
                asSentence(applied.map((c) => t(c)), t('and')))}
            </p>
          )}

          <div className="card-side-div buttons-row-center margin-top">
            <button
              type="button"
              className="modern-button small-long"
              onClick={onSelect}
              disabled={isCurrent}
            >
              {t('Select')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RaceCards() {
  const dispatch = useDispatch();
  const player = useSelector((state) => state.playerSheet.player);
  const currentRace = player?.getRace?.() ?? '';
  const races = useMemo(() => getRaceNames(), []);

  const handleSelect = (name) => {
    dispatch(onSetCharacterRace(name));
    if (isMobile()) dispatch(setIsPlayerSheetSidebarCollapsed(true));
  };

  return (
    <div className="player-sheet-race-cards">
      {races.map((name) => (
        <RaceCard
          key={name}
          name={name}
          isCurrent={currentRace === name}
          onSelect={() => handleSelect(name)}
        />
      ))}
    </div>
  );
}
