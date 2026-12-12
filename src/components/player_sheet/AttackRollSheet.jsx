import { useCallback, useEffect, useRef, useState } from 'react';
import BottomSheet from '../common/BottomSheet';
import Button from '../common/Button';
import { rollAttack } from '../../lib/attackRoll';
import { rollDie } from '../../lib/dice';
import { t, tx } from '../../lib/i18n';
import '../../style/attack_roll.css';

/* The d20 scrambles briefly before it lands, like the dice roller's. */
const ROLL_DURATION_MS = 650;
const TICK_MS = 55;

/** "+ 7" / "− 2": the bonus beside the face, spaced so it reads as a sum. */
const spacedBonus = (n) => (n >= 0 ? `+ ${n}` : `− ${Math.abs(n)}`);

/** "[5, 3] + 3" — the dice and the bonus that made a damage roll. */
function damageLine(part) {
  const dice = part.rolls.length ? `[${part.rolls.join(', ')}]` : '';
  const bonus = part.bonus ? ` ${spacedBonus(part.bonus)}` : '';
  return `${dice}${bonus}`.trim();
}

/** The labels an extra die is shown under, by its key. */
const EXTRA_LABELS = {
  sneak: () => t('Sneak attack'),
};

/**
 * One attack's result: the d20, then damage, then — on a threat — the
 * confirmation and the critical damage, then any precision dice.
 */
function AttackResult({ attack, result, rolling, face }) {
  const settled = !rolling;
  const mood = settled && (result.natural20 ? 'is-natural20' : (result.natural1 ? 'is-natural1' : ''));
  const extrasTotal = result.extras.reduce((sum, x) => sum + x.total, 0);

  return (
    <div className={['attack-roll-block', mood].filter(Boolean).join(' ')}>
      {attack.label && <span className="sh-eyebrow attack-roll-block-label">{attack.label}</span>}
      <div className="attack-roll-hit">
        <span className={['attack-roll-d20', rolling ? 'is-rolling' : 'is-settled'].join(' ')}>
          {rolling ? face : result.d20}
        </span>
        <div className="attack-roll-hit-text">
          <span className="sh-eyebrow">{t('To hit')}</span>
          <span className="attack-roll-total sh-num">{settled ? result.total : '…'}</span>
          <span className="sh-faint attack-roll-sum">
            {settled ? `${result.d20} ${spacedBonus(attack.bonus)}` : ''}
          </span>
        </div>
      </div>

      {settled && result.natural1 && (
        <p className="attack-roll-banner is-fumble">{t('Natural 1: the attack misses automatically.')}</p>
      )}
      {settled && result.natural20 && (
        <p className="attack-roll-banner is-natural20">{t('Natural 20: the attack hits automatically.')}</p>
      )}

      {settled && result.damage && (
        <div className="attack-roll-damage">
          <div className="attack-roll-line">
            <span>{t('Damage')} <span className="sh-faint">({attack.damage})</span></span>
            <span className="sh-faint attack-roll-dice">{damageLine(result.damage)}</span>
            <span className="attack-roll-value sh-num">{result.damage.total}</span>
          </div>
          {result.extras.map((extra) => (
            <div key={extra.key} className="attack-roll-line is-extra">
              <span>
                {(EXTRA_LABELS[extra.key] ?? (() => extra.key))()}{' '}
                <span className="sh-faint">(+{extra.count}d{extra.sides})</span>
              </span>
              <span className="sh-faint attack-roll-dice">[{extra.rolls.join(', ')}]</span>
              <span className="attack-roll-value sh-num">+{extra.total}</span>
            </div>
          ))}
          {result.extras.length > 0 && (
            <>
              {attack.extraNote && <p className="sh-faint attack-roll-note">{attack.extraNote}</p>}
              <div className="attack-roll-line is-sum">
                <span>{t('With sneak attack')}</span>
                <span />
                <span className="attack-roll-value sh-num">{result.damage.total + extrasTotal}</span>
              </div>
            </>
          )}
        </div>
      )}

      {settled && result.threat && result.confirm && (
        <div className="attack-roll-threat">
          <span className="sh-eyebrow attack-roll-threat-title">{t('Critical threat')}</span>
          <div className="attack-roll-line">
            <span>{t('Confirmation roll')}</span>
            <span className="sh-faint attack-roll-dice">{`${result.confirm.d20} ${spacedBonus(attack.bonus)}`}</span>
            <span className="attack-roll-value sh-num">{result.confirm.total}</span>
          </div>
          {result.confirm.auto === 'hit' && (
            <p className="sh-faint attack-roll-note">{t('A natural 20 on the confirmation: the critical is confirmed.')}</p>
          )}
          {result.confirm.auto === 'miss' && (
            <p className="sh-faint attack-roll-note">{t('A natural 1 on the confirmation: it is a normal hit.')}</p>
          )}
          {result.confirm.auto === null && (
            <p className="sh-faint attack-roll-note">{t("If the confirmation also hits the target's AC, the damage is the critical one.")}</p>
          )}
          {result.confirm.auto !== 'miss' && (
            <div className="attack-roll-line is-critical">
              <span>{tx('Critical damage (×{0})', result.critical.multiplier)}</span>
              <span className="sh-faint attack-roll-dice">
                {result.critical.parts.map((part) => part.total).join(' + ')}
                {extrasTotal > 0 ? ` + ${extrasTotal}` : ''}
              </span>
              <span className="attack-roll-value sh-num">{result.critical.total + extrasTotal}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * An attack row, rolled: the d20 to hit and the damage together, opened from
 * the die button on the combat page's attack list.
 *
 * Every number comes from `rollAttack` (lib/attackRoll.js); this only shows
 * it. A natural 20 glows, a natural 1 turns red and rolls no damage, and a
 * threat shows the confirmation roll beside the normal and the critical
 * damage — the app cannot see the target's AC, so the table decides.
 *
 * A row can be one attack or a sequence (two-weapon fighting: the main hand,
 * then each off-hand attack), each rolled and shown on its own.
 *
 * @param {object|null} attack `{ name, bonus, damage, threatLow, multiplier,
 *   extraDice?, extraNote? }`, or `{ name, sequence: [ ...those, with label ] }`.
 *   Null keeps the sheet closed.
 */
export default function AttackRollSheet({ attack, onClose }) {
  const [results, setResults] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [faces, setFaces] = useState([]);
  const timerRef = useRef(null);

  const sequence = attack ? (Array.isArray(attack.sequence) ? attack.sequence : [attack]) : [];

  const roll = useCallback(() => {
    if (!attack) return;
    const list = Array.isArray(attack.sequence) ? attack.sequence : [attack];
    clearInterval(timerRef.current);
    const next = list.map((a) => rollAttack(a));
    setResults(next);
    setRolling(true);
    setFaces(next.map(() => rollDie(20)));
    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      if (Date.now() - startedAt >= ROLL_DURATION_MS) {
        clearInterval(timerRef.current);
        setRolling(false);
        return;
      }
      setFaces(next.map(() => rollDie(20)));
    }, TICK_MS);
  }, [attack]);

  /* Opening the sheet is the roll: the button was pressed to roll. */
  useEffect(() => {
    if (attack) roll();
    else {
      clearInterval(timerRef.current);
      setResults(null);
    }
  }, [attack, roll]);
  useEffect(() => () => clearInterval(timerRef.current), []);

  /* Both, not just the results: on the render that closes the sheet the
     attack is already gone while the last results are still held, and the
     content reads the attack — that crash took the whole page down. */
  const ready = attack && results && results.length === sequence.length;

  return (
    <BottomSheet open={!!attack} onClose={onClose} eyebrow={t('Attack roll')} title={attack?.name}>
      {ready && (
        <div className="attack-roll" aria-live="polite">
          {sequence.map((a, i) => (
            <AttackResult key={i} attack={a} result={results[i]} rolling={rolling} face={faces[i] ?? 20} />
          ))}
          <div className="attack-roll-actions">
            <Button variant="primary" icon="casino" onClick={roll} disabled={rolling}>{t('Roll again')}</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
