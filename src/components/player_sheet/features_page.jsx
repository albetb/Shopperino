import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { onAddBonusLanguage, onRemoveBonusLanguage } from '../../store/thunks/playerSheetThunks';
import { onSetPlayerAlignment, onSetExClass, onSetPlayerDeity } from '../../store/thunks/playerSheetThunks';
import { getClassData, getRaceData } from '../../lib/player';
import { getAllowedEthics, getAllowedMorals } from '../../lib/alignment';
import { listDeities } from '../../lib/utils';
import { getClassStats, renderFeature, ClassFeaturePills } from './class_cards';
import StatBar from './stat_bar';
import { useUnits } from '../hooks/useUnits';
import Card from '../common/Card';
import Filigree from '../common/Filigree';
import Pill from '../common/Pill';
import Button from '../common/Button';
import IconButton from '../common/IconButton';
import EmptyState from '../common/EmptyState';
import Icon from '../common/Icon';
import Switch from '../common/Switch';
import '../../style/player_sheet.css';
import { t, tx, tName } from '../../lib/i18n';

const FEATURE_CARD_KEYS = ['alignment', 'languages', 'weaponArmor', 'racialTraits', 'classTraits'];

/* Sentinel option value for a patron outside the SRD table. */
const CUSTOM_DEITY = '__custom__';

function CollapsibleCard({ eyebrow, title, action, open, onToggle, children }) {
  const toggle = (
    <IconButton
      ghost size="sm"
      icon={open ? 'expand_less' : 'expand_more'}
      onClick={onToggle}
      aria-label={open ? t('Collapse') : t('Expand')}
    />
  );
  return (
    <Card
      className="card-width-spellbook"
      eyebrow={eyebrow}
      title={title}
      action={action ? <span className="sh-row-h" style={{ gap: 'var(--space-1)' }}>{action}{toggle}</span> : toggle}
      padding
      onHeadClick={onToggle}
    >
      {open && children}
    </Card>
  );
}

export default function FeaturesPage() {
  const dispatch = useDispatch();
  const u = useUnits();
  const player = useSelector(state => state.playerSheet.player);
  const [collapsed, setCollapsed] = useState(() =>
    Object.fromEntries(FEATURE_CARD_KEYS.map(k => [k, true]))
  );
  const isOpen = key => !collapsed[key];
  const toggleCard = key => setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));

  const autoLangs = useMemo(() => player?.getAutomaticLanguages?.() ?? [], [player]);
  const tongueOfSunAndMoon = player?.hasTongueOfSunAndMoon?.() ?? false;
  const learnedBonus = useMemo(() => player?.getBonusLanguagesLearned?.() ?? [], [player]);
  const allLangs = useMemo(() => [...autoLangs, ...learnedBonus], [autoLangs, learnedBonus]);
  const maxBonus = useMemo(() => player?.getMaxBonusLanguages?.() ?? 0, [player]);
  const bonusOptions = useMemo(() => player?.getBonusLanguagesOptions?.() ?? [], [player]);
  const extraLangCost = useMemo(() => {
    if (learnedBonus.length < maxBonus) return 0;
    return player?.isClassSkill?.('Speak Language') ? 1 : 2;
  }, [player, learnedBonus.length, maxBonus]);

  const classData = useMemo(() => getClassData(player?.getClass?.() ?? player?.class ?? ''), [player]);
  const raceData  = useMemo(() => getRaceData(player?.getRace?.() ?? player?.race ?? ''), [player]);

  const weaponArmorTable = useMemo(() => {
    const weapons = [
      ...(classData?.weaponProficiency ?? []),
      ...(raceData?.weaponProficiency ?? []),
      ...(raceData?.weaponFamiliarity ?? []),
    ];
    const armorMap = {
      light: [t('Light armor')],
      medium: [t('Light armor'), t('Medium armor')],
      heavy: [t('Light armor'), t('Medium armor'), t('Heavy armor')],
      no: [],
    };
    const armors = [...(armorMap[classData?.armorProficiency] ?? []), ...(classData?.shieldProficiency ? [t('Shield')] : [])];
    const rowCount = Math.max(weapons.length, armors.length, 1);
    return { weapons, armors, rowCount };
  }, [classData, raceData]);

  const raceWeaponTraitDescriptions = useMemo(() => {
    return (raceData?.traits ?? [])
      .filter(t => t.name === 'Weapon Proficiency' || t.name === 'Weapon Familiarity')
      .map(t => t.description);
  }, [raceData]);

  const classWeaponArmorProficiencyText = useMemo(() => {
    if (classData?.weaponArmorProficiency) return classData.weaponArmorProficiency;
    const feature = (classData?.classFeatures ?? []).find(f =>
      String(f).trimStart().startsWith('Weapon and Armor Proficiency')
    );
    return feature ? String(feature).trim() : '';
  }, [classData]);

  const racialTraitsFiltered = useMemo(() => {
    const skip = ['Weapon Proficiency', 'Weapon Familiarity', 'Automatic and bonus languages'];
    return (raceData?.traits ?? []).filter(t => !skip.includes(t.name));
  }, [raceData]);

  const className = player?.getClass?.() ?? player?.class ?? '';
  const raceName = player?.getRace?.() ?? player?.race ?? '';
  const classStats = useMemo(() => getClassStats(className, classData), [className, classData]);
  const classFeaturesFiltered = useMemo(() => {
    return (classData?.classFeatures ?? []).filter(
      f => !String(f).trimStart().startsWith('Weapon and Armor Proficiency')
    );
  }, [classData]);
  // The short entries carry the `[N]` gain-level markers the pills read; the
  // long list stays as the description a pill expands into. Fall back to the
  // long list for any class that has no short form.
  const classShortFeatures = useMemo(() => {
    const short = classData?.shortClassFeatures;
    return Array.isArray(short) && short.length > 0 ? short : classFeaturesFiltered;
  }, [classData, classFeaturesFiltered]);

  const [selectedLang, setSelectedLang] = useState('');
  const moralAlignment = player?.moralAlignment ?? 'Neutral';
  const ethicalAlignment = player?.ethicalAlignment ?? 'Neutral';
  const allowedMorals = useMemo(() => getAllowedMorals(className), [className]);
  const allowedEthics = useMemo(() => getAllowedEthics(className), [className]);
  const currentMoral = allowedMorals.includes(moralAlignment) ? moralAlignment : allowedMorals[0];
  const currentEthical = allowedEthics.includes(ethicalAlignment) ? ethicalAlignment : allowedEthics[0];
  const setAlignment = (key, value) => dispatch(onSetPlayerAlignment(key, value));
  const alignmentWarnings = player?.getAlignmentWarnings?.() ?? [];
  const hasCodeOfConduct = player?.hasCodeOfConduct?.() ?? false;
  const isExClass = player?.isExClass?.() ?? false;
  /* The comparison is on the English keys the player stores; only what is
     printed goes through the dictionary. */
  const alignmentTitle = currentMoral === 'Neutral' && currentEthical === 'Neutral'
    ? tName('alignments', 'Neutral')
    : `${tName('alignments', currentEthical)} ${tName('alignments', currentMoral)}`;

  // Deity: divine classes only. A name outside the SRD table is kept as free
  // text — the select then sits on the "Other" entry and reveals an input.
  const usesDeity = player?.usesDeity?.() ?? false;
  const deity = player?.getDeity?.() ?? '';
  const deityData = player?.getDeityData?.() ?? null;
  const deities = useMemo(() => listDeities(), []);
  const [customDeity, setCustomDeity] = useState(false);
  const deityIsCustom = customDeity || (deity !== '' && !deityData);
  const handleDeitySelect = value => {
    if (value === CUSTOM_DEITY) {
      setCustomDeity(true);
      dispatch(onSetPlayerDeity(''));
      return;
    }
    setCustomDeity(false);
    dispatch(onSetPlayerDeity(value));
  };

  const handleAdd = () => {
    const lang = (selectedLang || '').trim();
    if (!lang) return;
    dispatch(onAddBonusLanguage(lang));
    setSelectedLang('');
  };
  const handleRemove = lang => {
    if (autoLangs.includes(lang)) return;
    dispatch(onRemoveBonusLanguage(lang));
  };

  if (!player) {
    return (
      <div className="sh-stack" style={{ padding: 'var(--space-4)' }}>
        <EmptyState icon="extension" title={t('No character selected')} hint={t('Pick or create one from the sidebar.')} />
      </div>
    );
  }

  return (
    <div
      className="player-sheet-features-cards"
      style={{
        // No horizontal padding: each card carries its own 4% side margin via
        // .card-width-spellbook (92% width, centered). Padding here would make
        // the 92% resolve against a narrower box, shrinking the cards below the
        // 92% used on the other tabs.
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 'var(--space-4)',
        paddingBottom: 'var(--space-12)',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ marginTop: 'var(--space-3)', marginBottom: 'var(--space-4)', textAlign: 'center' }}>
        <Filigree>{t('Class & race features')}</Filigree>
        <div className="sh-display" style={{ fontSize: 'var(--font-size-2xl)' }}>
          {className ? tName('classes', className) : t('Classless')} · {raceName ? tName('races', raceName) : t('No race')}
        </div>
      </div>

      <CollapsibleCard
        eyebrow={t('Alignment')}
        title={alignmentTitle}
        open={isOpen('alignment')}
        onToggle={() => toggleCard('alignment')}
      >
        <div className="sh-stack">
          <label
            className="sh-field"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 'var(--space-2)' }}
          >
            <span className="sh-label" style={{ flex: '0 0 40%' }}>{t('Ethics')}</span>
            <select
              className="sh-select"
              style={{ flex: '0 0 60%' }}
              value={currentEthical}
              onChange={e => setAlignment('ethicalAlignment', e.target.value)}
            >
              {allowedEthics.map(e => <option key={e} value={e}>{tName('alignments', e)}</option>)}
            </select>
          </label>
          <label
            className="sh-field"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 'var(--space-2)' }}
          >
            <span className="sh-label" style={{ flex: '0 0 40%' }}>{t('Moral')}</span>
            <select
              className="sh-select"
              style={{ flex: '0 0 60%' }}
              value={currentMoral}
              onChange={e => setAlignment('moralAlignment', e.target.value)}
            >
              {allowedMorals.map(m => <option key={m} value={m}>{tName('alignments', m)}</option>)}
            </select>
          </label>

          {usesDeity && (
            <>
              <label
                className="sh-field"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 'var(--space-2)' }}
              >
                <span className="sh-label" style={{ flex: '0 0 40%' }}>{t('Deity')}</span>
                <select
                  className="sh-select"
                  style={{ flex: '0 0 60%' }}
                  value={deityIsCustom ? CUSTOM_DEITY : deity}
                  onChange={e => handleDeitySelect(e.target.value)}
                >
                  <option value="">{t('None')}</option>
                  {deities.map(d => (
                    <option key={d.name} value={d.name}>{d.name}</option>
                  ))}
                  <option value={CUSTOM_DEITY}>{t('Other…')}</option>
                </select>
              </label>

              {deityIsCustom && (
                <label
                  className="sh-field"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 'var(--space-2)' }}
                >
                  <span className="sh-label" style={{ flex: '0 0 40%' }}>{t('Name')}</span>
                  <input
                    className="sh-input"
                    style={{ flex: '0 0 60%' }}
                    type="text"
                    value={deity}
                    placeholder={t('Patron or cause')}
                    onChange={e => dispatch(onSetPlayerDeity(e.target.value))}
                  />
                </label>
              )}

              {deityData && (
                <div className="sh-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                  {tx(
                    '{0} · {1} · grants {2}',
                    deityData.ethical === 'Neutral' && deityData.moral === 'Neutral'
                      ? tName('alignments', 'Neutral')
                      : `${tName('alignments', deityData.ethical)} ${tName('alignments', deityData.moral)}`,
                    deityData.title,
                    deityData.domains.map((d) => tName('domains', d)).join(', ')
                  )}
                </div>
              )}
              {deityIsCustom && deity !== '' && (
                <div className="sh-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                  {t('Not in the core pantheon — alignment and domains are not checked.')}
                </div>
              )}
            </>
          )}

          {/* Warnings only: the selection above is never restricted, per the
              non-enforcing rule in CLAUDE.md. */}
          {alignmentWarnings.map(w => (
            <div key={w.code + w.message} className="sh-warn-strip">
              <Icon name="warning" />
              {w.message}
            </div>
          ))}

          {hasCodeOfConduct && (
            <>
              <label
                className="sh-field"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 'var(--space-2)' }}
              >
                <span className="sh-label" style={{ flex: '0 0 40%' }}>{t('Code broken')}</span>
                <span style={{ flex: '0 0 60%' }}>
                  <Switch
                    checked={isExClass}
                    aria-label={tx('Mark {0} as fallen', tName('classes', className))}
                    onChange={(value) => dispatch(onSetExClass(value))}
                  />
                </span>
              </label>
              {isExClass && (
                <div className="sh-warn-strip">
                  <Icon name="gavel" />
                  {t('Class features are lost until atonement. The sheet still shows them — track the loss at the table.')}
                </div>
              )}
            </>
          )}
        </div>
      </CollapsibleCard>

      <CollapsibleCard
        eyebrow={t('Languages')}
        /* The bonus-language count is beside the point once a monk can speak
           with any living creature, so the tongue pill replaces it rather than
           crowding in next to a number that no longer limits anything. */
        title={tongueOfSunAndMoon ? '' : `${learnedBonus.length} / ${maxBonus}`}
        /* The tongue pill sits in the head so it is readable with the card
           collapsed — an alert nobody can see until they expand the thing it
           is about is not an alert. The sentence explaining it is inside. */
        action={
          <>
            {tongueOfSunAndMoon && (
              <Pill tone="accent" icon="translate">{t('Tongue of the sun and moon')}</Pill>
            )}
            {learnedBonus.length > maxBonus && (
              <Pill tone="warn" icon="warning">+{(learnedBonus.length - maxBonus) * extraLangCost} SP</Pill>
            )}
          </>
        }
        open={isOpen('languages')}
        onToggle={() => toggleCard('languages')}
      >
        <div className="sh-stack">
          {/* Tongue of the sun and moon has no use to spend and no number, so
              it earns no card — but it makes this whole list beside the point,
              which is why it belongs here rather than in the class prose. */}
          {tongueOfSunAndMoon && (
            <div className="sh-warn-strip">
              <Icon name="translate" />
              <span>
                {tx('You can speak with {0}, whatever language the list below holds.', <b>{t('any living creature')}</b>)}
              </span>
            </div>
          )}
          {allLangs.length === 0
            ? <EmptyState icon="translate" title={t('No languages known')} />
            : allLangs.map(lang => {
                const isAuto = autoLangs.includes(lang);
                return (
                  <div key={lang} className="sh-row-h sh-spread" style={{ padding: 'var(--space-2) 0', borderBottom: '1px solid var(--border-soft)' }}>
                    <span className="sh-row-h" style={{ gap: 'var(--space-2)' }}>
                      <span className="sh-display" style={{ fontSize: 'var(--font-size-md)' }}>{tName('languages', lang)}</span>
                      {isAuto && <Pill tone="ghost">{t('auto')}</Pill>}
                    </span>
                    <IconButton
                      ghost size="sm" icon="remove"
                      onClick={() => handleRemove(lang)}
                      disabled={isAuto}
                      aria-label={tx('Remove {0}', tName('languages', lang))}
                    />
                  </div>
                );
              })}
          <div className="sh-row-h" style={{ gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
            <select
              className="sh-select"
              style={{ flex: 1 }}
              value={selectedLang}
              onChange={e => setSelectedLang(e.target.value)}
              aria-label={t('Choose language to add')}
            >
              <option value="">{t('— choose —')}</option>
              {bonusOptions.map(lang => <option key={lang} value={lang}>{tName('languages', lang)}</option>)}
            </select>
            <Button
              icon="add"
              onClick={handleAdd}
              disabled={!selectedLang.trim()}
              variant="primary"
              size="sm"
            >{t('Add')}</Button>
          </div>
        </div>
      </CollapsibleCard>

      <CollapsibleCard
        eyebrow={t('Weapons & armor')}
        title={t('Proficiency')}
        open={isOpen('weaponArmor')}
        onToggle={() => toggleCard('weaponArmor')}
      >
        <table className="player-sheet-weapon-armor-table">
          <thead>
            <tr><th>{t('Weapons')}</th><th>{t('Armors')}</th></tr>
          </thead>
          <tbody>
            {Array.from({ length: weaponArmorTable.rowCount }, (_, i) => (
              <tr key={i}>
                <td>{tName('proficiencies', weaponArmorTable.weapons[i] ?? '')}</td>
                <td>{weaponArmorTable.armors[i] ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="player-sheet-class-features">
          {classWeaponArmorProficiencyText ? renderFeature(classWeaponArmorProficiencyText, 0, u.text) : null}
          {raceWeaponTraitDescriptions.map((desc, i) => renderFeature(desc, `race-${i}`, u.text))}
        </div>
      </CollapsibleCard>

      <CollapsibleCard
        eyebrow={t('Race')}
        title={raceName ? tx('{0} traits', tName('races', raceName)) : t('Racial traits')}
        open={isOpen('racialTraits')}
        onToggle={() => toggleCard('racialTraits')}
      >
        {racialTraitsFiltered.length === 0
          ? <EmptyState icon="auto_fix_high" title={t('No racial traits')} />
          : (
            <div className="player-sheet-class-features">
              {racialTraitsFiltered.map((trait, i) => renderFeature(`${tName('traits', trait.name)}: ${trait.description}`, i, u.text))}
            </div>
          )}
      </CollapsibleCard>

      <CollapsibleCard
        eyebrow={t('Class')}
        title={className ? tx('{0} features', tName('classes', className)) : t('Class features')}
        open={isOpen('classTraits')}
        onToggle={() => toggleCard('classTraits')}
      >
        {!classData
          ? <EmptyState icon="extension" title={t('No class selected')} />
          : (
            <>
              {classStats && (
                <div className="player-sheet-class-bars">
                  <StatBar label={t('Life')} {...classStats.life} />
                  <StatBar label={t('Attack')} {...classStats.attack} />
                  <StatBar label={t('Armor')} {...classStats.armor} />
                  <StatBar label={t('Abilities')} {...classStats.abilities} />
                  <StatBar label={t('Spells')} {...classStats.spells} />
                  <div className="player-sheet-class-bars-saves">
                    <StatBar label={t('Fortitude')} {...classStats.fort} className="short" />
                    <StatBar label={t('Reflex')} {...classStats.reflex} className="short" />
                    <StatBar label={t('Will')} {...classStats.will} className="short" />
                  </div>
                </div>
              )}
              <div className="player-sheet-class-features">
                <ClassFeaturePills
                  features={classShortFeatures}
                  longFeatures={classFeaturesFiltered}
                  level={player?.getLevel?.() ?? 1}
                />
              </div>
            </>
          )}
      </CollapsibleCard>
    </div>
  );
}
