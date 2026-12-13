import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { addCardByLink } from '../../store/slices/appSlice';
import {
  onAddCondition,
  onRemoveCondition,
  onRemovePotionEffect,
  onRemoveSharedEffect,
} from '../../store/thunks/playerSheetThunks';
import { ActiveEffectPills } from './potions_card';
import ReceiveEffectSheet from './ReceiveEffectSheet';
import { getAllConditions, conditionSlug, isMobile } from '../../lib/utils';
import IconButton from '../common/IconButton';
import BottomSheet from '../common/BottomSheet';
import Button from '../common/Button';
import Stepper from '../common/Stepper';
import Icon from '../common/Icon';
import '../../style/conditions.css';
import { t, tx, tName } from '../../lib/i18n';

/* Conditions that need a sub-choice when added. Ability Damaged/Drained
   target a single ability; Energy Drained carries a count of negative
   levels. Everything else is a plain on/off toggle. */
const ABILITY_PARAM = new Set(['Ability Damaged', 'Ability Drained']);
const AMOUNT_PARAM = new Set(['Energy Drained']);

/* Derived from HP and applied automatically (see Player.getHpDerivedConditions).
   These never appear in the picker and can't be removed by hand. */
const HP_DERIVED = new Set(['Dead', 'Dying', 'Disabled']);

/* Pill colouring. Positives are a short hardcoded list; Grappling is the
   one neutral state; everything else reads as a negative (red). */
const POSITIVE = new Set(['Invisible', 'Incorporeal', 'Stable']);
const NEUTRAL = new Set(['Grappling']);

function conditionTone(name) {
  if (POSITIVE.has(name)) return 'positive';
  if (NEUTRAL.has(name)) return 'neutral';
  return 'negative';
}

const ABILITIES = [
  { key: 'Str', label: t('Strength') },
  { key: 'Dex', label: t('Dexterity') },
  { key: 'Con', label: t('Constitution') },
  { key: 'Int', label: t('Intelligence') },
  { key: 'Wis', label: t('Wisdom') },
  { key: 'Cha', label: t('Charisma') },
];

/* `c.name` is the English key the player stores and every set above compares
   against; only what reaches the pill is translated. */
function formatConditionLabel(c) {
  const name = tName('conditions', c.name);
  if (c.ability) return `${name} · ${c.ability}${Number.isFinite(c.amount) ? ` −${c.amount}` : ''}`;
  if (Number.isFinite(c.amount)) return `${name} ×${c.amount}`;
  return name;
}

/**
 * Effects another character is running on this one, as removable pills.
 *
 * Beside the conditions and the running potions rather than on a card of its
 * own, for the same reason those two are: a bard's music is one more thing
 * temporarily true about this character, and the numbers it moves are the ones
 * on this page.
 *
 * The pill says whose it is. Two bards in a party is not unusual, and "Inspire
 * courage" twice over tells the reader nothing about which one to end.
 */
function SharedEffectPills({ effects, onRemove }) {
  if (effects.length === 0) return null;
  return (
    <div className="cond-pills">
      {effects.map((effect) => {
        const name = tName('classFeatures', effect.name);
        return (
          <span className="cond-pill cond-pill--positive" key={`${effect.id}:${effect.index}`}>
            <span className="cond-pill-label">
              {name}
              {effect.bonus > 0 && ` +${effect.bonus}`}
              {effect.skill && ` · ${tName('skills', effect.skill)}`}
              {effect.from && <span className="sh-faint"> · {effect.from}</span>}
            </span>
            <button
              type="button"
              className="cond-pill-x"
              onClick={() => onRemove(effect.index)}
              aria-label={tx('End {0}', name)}
            >
              <Icon name="close" size={12} />
            </button>
          </span>
        );
      })}
    </div>
  );
}

/**
 * Conditions, as a section inside the Health card rather than a card of its
 * own — a condition is something happening to the character's health, and
 * splitting it from the hit points it modifies meant reading two cards to see
 * one state. Three of the conditions here (Dead, Dying, Disabled) are derived
 * straight from the HP number now sitting directly above.
 *
 * Renders a compact heading with an add button, the active pills, and the
 * picker sheet. No card chrome and no collapse of its own — the Health card
 * owns both.
 */
export default function ConditionsSection() {
  const dispatch = useDispatch();
  const player = useSelector(state => state.playerSheet?.player);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  /* When set, the picker shows the sub-choice step for this condition
     instead of the list. */
  const [config, setConfig] = useState(null); // { name, ability, amount }

  const sharedEffects = player?.getResolvedSharedEffects?.() ?? [];
  const derived = player?.getDerivedConditions?.() ?? [];
  const manualAll = player?.getConditions?.() ?? [];
  // A condition that is also auto-derived (e.g. Paralyzed from Dex 0) renders
  // once, as the locked derived pill — drop the manual duplicate.
  const derivedKeys = new Set(derived.map(c => `${c.name}::${c.ability ?? ''}`));
  const manual = manualAll.filter(c => !derivedKeys.has(`${c.name}::${c.ability ?? ''}`));
  // Conditions selectable in the picker — derived ones are excluded.
  /* Carries the displayed name beside the English one. Both are needed: every
     dispatch below is keyed on the English, while the list is sorted and
     searched on what the reader can actually see. Sorting an Italian list in
     English order files Affaticato under F, and a search box that matches the
     English is a search box that ignores what you typed. */
  const allConditions = useMemo(
    () => getAllConditions()
      .filter(c => !HP_DERIVED.has(c.name))
      .map(c => ({ ...c, label: tName('conditions', c.name) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allConditions;
    return allConditions.filter(c => c.label.toLowerCase().includes(q));
  }, [allConditions, query]);

  if (!player) return null;

  const total = derived.length + manual.length;

  const openPicker = () => {
    setQuery('');
    setConfig(null);
    setPickerOpen(true);
  };

  const closePicker = () => {
    setPickerOpen(false);
    setConfig(null);
    setQuery('');
  };

  const openDescription = name =>
    dispatch(addCardByLink({ links: `abilitiesAndConditions#${conditionSlug(name)}` }));

  const removeCondition = c => dispatch(onRemoveCondition(c.name, c.ability ?? null));

  /* True when the condition can no longer be added (all variants taken). */
  const isExhausted = name => {
    if (ABILITY_PARAM.has(name)) {
      return ABILITIES.every(a => player.hasCondition(name, a.key));
    }
    return player.hasCondition(name);
  };

  /* A plain on/off condition toggles from the list — the same tap that added
     it takes it back. The parameterised ones (Ability Damaged, Energy Drained)
     do not: there is more than one of each active at a time, so a second tap
     has to mean "add another", and they are removed from their own pill. */
  const isToggleable = name => !ABILITY_PARAM.has(name) && !AMOUNT_PARAM.has(name);

  const pickCondition = name => {
    if (ABILITY_PARAM.has(name)) {
      const firstFree = ABILITIES.find(a => !player.hasCondition(name, a.key));
      setConfig({ name, ability: firstFree?.key ?? 'Str', amount: 1 });
      return;
    }
    if (AMOUNT_PARAM.has(name)) {
      setConfig({ name, ability: null, amount: 1 });
      return;
    }
    if (player.hasCondition(name)) {
      dispatch(onRemoveCondition(name, null));
      return;
    }
    dispatch(onAddCondition({ name }));
  };

  const confirmConfig = () => {
    if (!config) return;
    const cond = { name: config.name, amount: config.amount };
    if (config.ability) cond.ability = config.ability;
    dispatch(onAddCondition(cond));
    setConfig(null); // back to the list so more can be added
  };

  const isAbilityConfig = config && ABILITY_PARAM.has(config.name);

  const renderPill = (c, { removable }) => (
    <span className={`cond-pill cond-pill--${conditionTone(c.name)}`} key={`${c.name}:${c.ability ?? ''}`}>
      <button
        type="button"
        className="cond-pill-label"
        onClick={() => openDescription(c.name)}
        title={t('Show description')}
      >
        {formatConditionLabel(c)}
      </button>
      {removable ? (
        <button
          type="button"
          className="cond-pill-x"
          onClick={() => removeCondition(c)}
          aria-label={`${t('Remove')} ${tName('conditions', c.name)}`}
        >
          <Icon name="close" size={12} />
        </button>
      ) : (
        <span className="cond-pill-auto" title={t('Applied automatically from HP')}>
          <Icon name="deceased" size={12} />
        </span>
      )}
    </span>
  );

  return (
    <div className="cond-wrap">
      <div className="cond-head">
        <span className="sh-eyebrow">{t('Conditions')}</span>
        <span className="cond-head-actions">
          {total > 0 && <span className="sh-faint cond-head-count">{total}</span>}
          <IconButton
            icon="add"
            ghost size="sm"
            onClick={openPicker}
            title={t('Add condition')}
            aria-label={t('Add condition')}
          />
        </span>
      </div>

      {total > 0 && (
        <div className="cond-pills">
          {derived.map(c => renderPill(c, { removable: false }))}
          {manual.map(c => renderPill(c, { removable: true }))}
        </div>
      )}

      {/* Potions and oils currently running. They sit here rather than on the
          potions card because a running effect is the same kind of fact as a
          condition — temporarily true about the character, and wanted beside
          the hit points it may be propping up. */}
      <ActiveEffectPills onRemove={(index) => dispatch(onRemovePotionEffect(index))} />

      {/* And what another character is running on this one. */}
      <SharedEffectPills
        effects={sharedEffects}
        onRemove={(index) => dispatch(onRemoveSharedEffect(index))}
      />

      {/* The offer a scanned code makes. It opens over this page because this
          is where what it does can be seen. */}
      <ReceiveEffectSheet />

      <BottomSheet
        open={pickerOpen}
        onClose={closePicker}
        title={config ? tName('conditions', config.name) : t('Add condition')}
        eyebrow={t('Conditions')}
        /* Fixed height while browsing the list: it filters as you type, and a
           shrinking sheet drags its own search box under a phone keyboard.
           The sub-choice step is short and fixed, so it keeps its own size. */
        fixedHeight={!config}
        subheader={config ? null : (
          <input
            type="text"
            className="sh-input"
            placeholder={t('Search conditions…')}
            value={query}
            onChange={e => setQuery(e.target.value)}
            /* Not on a phone: the keyboard would cover the list on opening. */
            autoFocus={!isMobile()}
          />
        )}
      >
        {config ? (
          <div className="cond-config">
            {isAbilityConfig && (
              <div className="cond-config-block">
                <span className="sh-eyebrow">{t('Ability')}</span>
                <div className="cond-chips">
                  {ABILITIES.map(a => {
                    const taken = player.hasCondition(config.name, a.key);
                    const on = config.ability === a.key;
                    return (
                      <button
                        type="button"
                        key={a.key}
                        className={['sh-chip', on && 'is-on'].filter(Boolean).join(' ')}
                        disabled={taken}
                        onClick={() => setConfig(prev => ({ ...prev, ability: a.key }))}
                        title={taken ? t('Already active') : a.label}
                      >
                        {a.key}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="cond-config-block">
              <span className="sh-eyebrow">{isAbilityConfig ? t('Points') : t('Negative levels')}</span>
              <Stepper
                value={config.amount}
                min={1}
                max={30}
                onChange={v => setConfig(prev => ({ ...prev, amount: v }))}
              />
            </div>
            <div className="cond-config-actions">
              <Button variant="ghost" icon="arrow_back" onClick={() => setConfig(null)}>{t('Back')}</Button>
              <Button variant="primary" icon="check" onClick={confirmConfig}>{t('Add')}</Button>
            </div>
          </div>
        ) : (
          <div className="cond-list">
            {filtered.length === 0 ? (
              <div className="sh-faint" style={{ padding: 'var(--space-3)' }}>{t('No matches.')}</div>
            ) : (
              filtered.map(c => {
                const exhausted = isExhausted(c.name);
                const canToggle = isToggleable(c.name);
                /* Only a condition that cannot be toggled off gets disabled —
                   a taken toggleable one stays live so the tap can remove it. */
                const locked = exhausted && !canToggle;
                return (
                  <button
                    type="button"
                    key={c.slug}
                    className="cond-list-item"
                    disabled={locked}
                    aria-pressed={canToggle ? exhausted : undefined}
                    onClick={() => pickCondition(c.name)}
                  >
                    <span className="cond-list-name">
                      {c.label}
                      {exhausted && <Icon name="check" size={14} />}
                      {!exhausted && !canToggle && <Icon name="tune" size={14} />}
                    </span>
                    <span className="cond-list-desc">{c.summary}</span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
