import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { t, tx, tName } from '../../lib/i18n';
/* Aliased: two handlers in this file take a parameter called `featName`. */
import { featName as displayFeatName } from '../../lib/i18n/creatureText';
import { loadFile } from '../../lib/loadFile';
import { meetsPrerequisites } from '../../lib/featPrerequisites';
import {
  REPEATABLE_NO_CHOICE,
  REPEATABLE_WITH_CHOICE,
  getChoicesForFeat,
  getChoiceUnavailableReason,
  formatFeatWithChoice,
  getBaseFeatName,
} from '../../lib/featChoices';
import {
  onAddFeat,
  onRemoveFeatAt,
} from '../../store/thunks/playerSheetThunks';
import FeatChoicePopover from './FeatChoicePopover';
import { isMobile } from '../../lib/utils';
import { slug } from '../../lib/slugUtils';
import SpellLink from '../common/spell_link';
import Card from '../common/Card';
import Pill from '../common/Pill';
import Button from '../common/Button';
import IconButton from '../common/IconButton';
import Filigree from '../common/Filigree';
import EmptyState from '../common/EmptyState';
import BottomSheet from '../common/BottomSheet';
import Icon from '../common/Icon';
import { useUnits } from '../hooks/useUnits';

export default function FeatsPage() {
  const u = useUnits();
  const dispatch = useDispatch();
  const player = useSelector(state => state.playerSheet?.player);
  const [isSelection, setIsSelection] = useState(false);
  const [filterPrereqs, setFilterPrereqs] = useState(false);
  const [filterSuggested, setFilterSuggested] = useState(false);
  const [filterBonusPool, setFilterBonusPool] = useState(false);
  const [query, setQuery] = useState('');
  const [popoverState, setPopoverState] = useState(null);

  const playerClass = player?.getClass?.() ?? '';

  const featsData = useMemo(() => loadFile('feats') || [], []);
  /* Keyed by lower-cased name: classes.json and feats.json disagree about the
     capitalisation of several feats ("Stunning Fist" against "Stunning fist"),
     and an exact-match lookup silently returned nothing for those — which is
     why granted feats showed no description. */
  const featMap = useMemo(() => {
    const m = {};
    featsData.forEach(f => { if (f?.Name) m[f.Name.toLowerCase()] = f; });
    return new Proxy(m, {
      get: (target, key) => (typeof key === 'string' ? target[key.toLowerCase()] : target[key]),
    });
  }, [featsData]);

  const playerFeats = useMemo(() => player?.getFeats?.() ?? [], [player]);
  const count = playerFeats.length;
  const max = player?.getFeatPointsMax?.() ?? 1;
  // A fighter or wizard runs two independent budgets: the general allotment
  // everyone gets, and bonus slots only certain feats can fill. Which feats
  // count against which pool is the model's decision, not this component's.
  const hasBonusPool = player?.hasClassBonusFeatPool?.() ?? false;
  const bonusMax = player?.getClassBonusFeatSlotsMax?.() ?? 0;
  const bonusUsed = player?.getClassBonusFeatsUsed?.() ?? 0;
  const bonusLabel = player?.getClassBonusFeatLabel?.() ?? 'bonus';
  const generalUsed = player?.getGeneralFeatsUsed?.() ?? count;
  // Feats the class hands over rather than sells: the wizard's Scribe Scroll,
  // the ranger's combat-style feats, and the monk's chosen bonus feats. All
  // cost nothing from either budget, so they are listed apart and cannot be
  // removed here — the ones that are chosen are chosen on their class card.
  const grantedFeats = useMemo(() => {
    const automatic = player?.getGrantedFeats?.() ?? [];
    const styleFeats = player?.getCombatStyleFeats?.() ?? [];
    const chosenBonus = (player?.getChosenClassBonusFeats?.() ?? [])
      .map(({ level, feat }) => ({ level, feat }));
    return [...automatic, ...styleFeats, ...chosenBonus]
      .sort((a, b) => a.level - b.level);
  }, [player]);
  const grantedNames = useMemo(
    () => new Set(grantedFeats.map(g => g.feat.toLowerCase())),
    [grantedFeats]
  );
  // Per CLAUDE.md: rules are signaled, never enforced. The "Choose feat"
  // button is always available; the warning pills below flag a pool whose
  // selection count is above its own allotment.
  const overCap = generalUsed > max;
  const bonusOverCap = hasBonusPool && bonusUsed > bonusMax;

  const isAllowedFeat = featName => {
    const baseName = getBaseFeatName(featName);
    if (REPEATABLE_NO_CHOICE.includes(baseName)) return true;
    if (REPEATABLE_WITH_CHOICE[baseName]) return true;
    return !playerFeats.includes(featName);
  };

  const availableFeats = useMemo(() => {
    const normalized = new Set(playerFeats.map(f => getBaseFeatName(f).toLowerCase()));
    const q = query.trim().toLowerCase();
    return featsData
      .filter(f => {
        if (!f?.Name) return false;
        // A class-granted feat is already held; offering it again would let it
        // be paid for twice.
        if (grantedNames.has(f.Name.toLowerCase())) return false;
        const baseName = getBaseFeatName(f.Name);
        const isRepeatable = REPEATABLE_NO_CHOICE.includes(baseName) || REPEATABLE_WITH_CHOICE[baseName];
        if (!isRepeatable && normalized.has(baseName.toLowerCase())) return false;
        if (filterPrereqs && !meetsPrerequisites(f, player)) return false;
        if (filterBonusPool && !(player?.isClassBonusFeat?.(f.Name) ?? false)) return false;
        if (filterSuggested && playerClass) {
          const sc = Array.isArray(f.suggestedClass) ? f.suggestedClass : [];
          if (!sc.includes(playerClass)) return false;
        }
        /* Both languages: the list prints the Italian name, so typing
           what is on screen has to find it. */
        if (q && !f.Name.toLowerCase().includes(q)
          && !displayFeatName(f.Name).toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (a.Name || '').localeCompare(b.Name || ''));
  }, [featsData, playerFeats, grantedNames, filterPrereqs, filterBonusPool, filterSuggested, playerClass, player, query]);

  const handleAddFeat = (featName, ev) => {
    const baseName = getBaseFeatName(featName);
    const choicesAvailable = getChoicesForFeat(baseName, playerFeats);
    // A feat that names its subject is meaningless without one — adding a bare
    // "Greater spell focus" would look like nothing happened, which is exactly
    // how the empty case used to read. Open the popover either way and let it
    // explain itself.
    const reason = choicesAvailable.length > 0
      ? ''
      : getChoiceUnavailableReason(baseName, playerFeats, { t, tx });
    if (choicesAvailable.length > 0 || reason) {
      // FeatChoicePopover only renders when given a position — capture the
      // click target's rect so the popover anchors next to the "+" button.
      const rect = ev?.currentTarget?.getBoundingClientRect?.();
      const position = rect
        ? { top: rect.bottom, left: rect.left }
        : { top: window.innerHeight / 2, left: window.innerWidth / 2 };
      setPopoverState({ feat: featName, choices: choicesAvailable, reason, position });
    } else {
      dispatch(onAddFeat(featName));
    }
  };

  const handleConfirmChoice = choice => {
    if (popoverState) {
      const baseName = getBaseFeatName(popoverState.feat);
      dispatch(onAddFeat(formatFeatWithChoice(baseName, choice)));
      setPopoverState(null);
    }
  };

  const handleRemove = index => dispatch(onRemoveFeatAt(index));

  const handleFeatClick = (feat, ev) => {
    // Allow adding even when over cap (warning is shown in the header).
    // Still respect non-repeatable feats — those shouldn't be picked twice.
    if (!isAllowedFeat(feat.Name)) return;
    handleAddFeat(feat.Name, ev);
  };

  if (!player) {
    return (
      <div className="sh-stack" style={{ padding: 'var(--space-4)' }}>
        <EmptyState icon="auto_awesome" title={t('No character selected')} hint={t('Pick or create one from the sidebar.')} />
      </div>
    );
  }

  const bonusWord = t(bonusLabel);
  const bonusWordCap = bonusWord.charAt(0).toUpperCase() + bonusWord.slice(1);

  return (
    <div className="sh-stack" style={{ padding: 'var(--space-4)', paddingBottom: 'var(--space-12)' }}>
      <div className="sh-row-h sh-spread">
        <div>
          <Filigree>
            {hasBonusPool
              ? tx('{0} of {1} general · {2} of {3} {4}', generalUsed, max, bonusUsed, bonusMax, bonusWord)
              : tx('{0} of {1} selected', count, max)}
          </Filigree>
          <div className="sh-display" style={{ fontSize: 'var(--font-size-2xl)' }}>{t('Feats')}</div>
          {(overCap || bonusOverCap) && (
            <div className="sh-row-h" style={{ marginTop: 'var(--space-1)', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              {overCap && (
                <Pill tone="warn" icon="warning">
                  {tx('{0} ({1} extra)', hasBonusPool ? t('General') : t('Over cap'), generalUsed - max)}
                </Pill>
              )}
              {bonusOverCap && (
                <Pill tone="warn" icon="warning">
                  {tx('{0} ({1} extra)', bonusWordCap, bonusUsed - bonusMax)}
                </Pill>
              )}
            </div>
          )}
        </div>
        <Button variant="primary" icon="add" onClick={() => { setIsSelection(true); setQuery(''); }}>
          {t('Choose feat')}
        </Button>
      </div>

      {grantedFeats.length > 0 && (
        <div className="sh-stack">
          {grantedFeats.map(({ level, feat }) => {
            const data = featMap[getBaseFeatName(feat)];
            return (
              <Card key={`granted-${feat}`} padding>
                <div className="sh-row-h" style={{ gap: 'var(--space-3)', alignItems: 'flex-start' }}>
                  <Icon name="workspace_premium" className="sh-accent-text" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* The feat's name leads — it is what the reader is looking
                        for — and the grant badge sits at the row's far edge,
                        where every other status pill on this page sits. */}
                    <span className="sh-row-h" style={{ gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                      <SpellLink link={`feats#${slug(getBaseFeatName(feat))}`}>
                        <span className="sh-display" style={{ fontSize: 'var(--font-size-lg)' }}>{displayFeatName(feat)}</span>
                      </SpellLink>
                      <Pill tone="accent" className="sh-push-right">{tx('granted · lv {0}', level)}</Pill>
                    </span>
                    {data?.shortDescription && (
                      <div className="sh-faint" style={{ fontSize: 'var(--font-size-xs)', marginTop: 'var(--space-1)' }}>
                        {u.text(data.shortDescription)}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
          <div className="sh-faint" style={{ fontSize: 'var(--font-size-xs)' }}>
            {t('Granted by the class — costs nothing from either budget.')}
          </div>
        </div>
      )}

      {playerFeats.length === 0 ? (
        grantedFeats.length === 0 && (
          <EmptyState icon="auto_awesome" title={t('No feats yet')} hint={t("Tap 'Choose feat' to start.")} />
        )
      ) : (
        <div className="sh-stack">
          {playerFeats.map((displayFeat, idx) => {
            const feat = featMap[getBaseFeatName(displayFeat)];
            // Selected feats show the curated one-liner (shortDescription),
            // not the verbose HTML Description.
            const desc = feat?.shortDescription || '';
            return (
              <Card key={`${displayFeat}-${idx}`} padding>
                <div className="sh-row-h" style={{ gap: 'var(--space-3)', alignItems: 'flex-start' }}>
                  <Icon name="auto_awesome" className="sh-accent-text" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <SpellLink link={`feats#${slug(getBaseFeatName(displayFeat))}`}>
                      <span className="sh-display" style={{ fontSize: 'var(--font-size-lg)' }}>{displayFeatName(displayFeat)}</span>
                    </SpellLink>
                    {desc && (
                      <div className="sh-faint" style={{
                        fontSize: 'var(--font-size-xs)',
                        marginTop: 'var(--space-1)',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}>{desc}</div>
                    )}
                  </div>
                  <IconButton
                    ghost size="sm"
                    icon="close"
                    onClick={() => handleRemove(idx)}
                    aria-label={t('Remove feat')}
                    title={t('Remove feat')}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={isSelection}
        onClose={() => { setIsSelection(false); setQuery(''); }}
        title={t('Choose a feat')}
        /* Fixed height: the list is filtered as you type, and a sheet that
           shrinks with it drags the search box down under the keyboard. */
        fixedHeight
        eyebrow={tx('{0} available', availableFeats.length)}
        subheader={
          <div className="sh-stack" style={{ gap: 'var(--space-2)' }}>
            <input
              type="text"
              className="sh-input"
              placeholder={t('Search feats…')}
              value={query}
              onChange={e => setQuery(e.target.value)}
              /* On a phone, focusing opens the keyboard over half the list
                 before anyone has asked to type; there, a tap does it. */
              autoFocus={!isMobile()}
            />
            <div className="sh-row-h" style={{ gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={['sh-chip', filterPrereqs && 'is-on'].filter(Boolean).join(' ')}
                aria-pressed={filterPrereqs}
                onClick={() => setFilterPrereqs(v => !v)}
              >
                {t('Prerequisites met')}
              </button>
              {/* Only a class that runs a second budget can filter to it — the
                  fighter's combat feats, the wizard's metamagic and item
                  creation. `bonusLabel` names the pool, so the chip reads
                  correctly for each without a per-class branch here. */}
              {hasBonusPool && (
                <button
                  type="button"
                  className={['sh-chip', filterBonusPool && 'is-on'].filter(Boolean).join(' ')}
                  aria-pressed={filterBonusPool}
                  onClick={() => setFilterBonusPool(v => !v)}
                >
                  {tx('{0} feats', bonusWordCap)}
                </button>
              )}
              {playerClass && (
                <button
                  type="button"
                  className={['sh-chip', filterSuggested && 'is-on'].filter(Boolean).join(' ')}
                  aria-pressed={filterSuggested}
                  onClick={() => setFilterSuggested(v => !v)}
                >
                  {tx('Suggested for {0}', tName('classes', playerClass))}
                </button>
              )}
            </div>
          </div>
        }
      >
        {availableFeats.length === 0 ? (
          <EmptyState icon="filter_alt_off" title={t('Nothing matches')} hint={t('Try clearing the search or filters.')} />
        ) : (
          <div className="sh-stack" style={{ gap: 'var(--space-1)' }}>
            {availableFeats.map(feat => {
              const baseName = getBaseFeatName(feat.Name);
              const isTaken = playerFeats.some(f => getBaseFeatName(f) === baseName);
              const isDisabled = isTaken
                && !REPEATABLE_NO_CHOICE.includes(baseName)
                && !REPEATABLE_WITH_CHOICE[baseName];
              const prereqOk = meetsPrerequisites(feat, player);
              const shortDesc = feat.shortDescription || '';
              return (
                <div key={feat.Name} style={{
                  display: 'flex',
                  flexDirection: 'column',
                  padding: 'var(--space-2) var(--space-3)',
                  borderRadius: 'var(--radius-sm)',
                  background: isDisabled ? 'transparent' : 'var(--surface-1)',
                  opacity: isDisabled ? 0.45 : 1,
                  gap: '0.25rem',
                }}>
                  <div className="sh-row-h sh-spread" style={{ gap: 'var(--space-2)' }}>
                    <span className="sh-row-h" style={{ gap: 'var(--space-2)', minWidth: 0, flex: 1 }}>
                      {/* The sheet's scrim sits above the info sidebar, so a
                          card opened from in here would render behind it and
                          read as a dead link. Close the sheet with the tap. */}
                      <span onClick={() => setIsSelection(false)}>
                        <SpellLink link={`feats#${slug(getBaseFeatName(feat.Name))}`}>
                          <span className="sh-display" style={{ fontSize: 'var(--font-size-md)' }}>{displayFeatName(feat.Name)}</span>
                        </SpellLink>
                      </span>
                      {!prereqOk && <Pill tone="warn" icon="warning">{t('prereq')}</Pill>}
                    </span>
                    <IconButton
                      ghost size="sm"
                      icon="add"
                      onClick={(ev) => handleFeatClick(feat, ev)}
                      disabled={isDisabled}
                      title={isDisabled ? t('Already selected') : t('Add feat')}
                      /* Named, because the list shows one of these per feat and
                         "Add" alone tells a screen reader nothing about which. */
                      aria-label={tx('Add {0}', displayFeatName(feat.Name))}
                    />
                  </div>
                  {shortDesc && (
                    <div className="sh-faint" style={{ fontSize: 'var(--font-size-xs)' }}>
                      {shortDesc}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </BottomSheet>

      {popoverState && (
        <FeatChoicePopover
          position={popoverState.position}
          choices={popoverState.choices}
          reason={popoverState.reason}
          featName={popoverState.feat}
          onConfirm={handleConfirmChoice}
          onClose={() => setPopoverState(null)}
        />
      )}
    </div>
  );
}
