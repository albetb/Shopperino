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

const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);

/** "[5, 3] + 3 = 11" — the dice, the bonus, and what they make. */
function damageLine(part) {
  const dice = part.rolls.length ? `[${part.rolls.join(', ')}]` : '';
  const bonus = part.bonus ? ` ${part.bonus > 0 ? '+' : '−'} ${Math.abs(part.bonus)}` : '';
  return `${dice}${bonus}`.trim();
}

/**
 * One attack row, rolled: the d20 to hit and the damage together, opened from
 * the die button on the combat page's attack list.
 *
 * Every number comes from `rollAttack` (lib/attackRoll.js); this only shows
 * it. A natural 20 glows, a natural 1 turns red and rolls no damage, and a
 * threat shows the confirmation roll beside the normal and the critical
 * damage — the app cannot see the target's AC, so the table decides.
 *
 * @param {{name: string, bonus: number, damage: string, threatLow: number|null,
 *   multiplier: number} | null} attack the row to roll; null keeps it closed
 */
export default function AttackRollSheet({ attack, onClose }) {
  const [result, setResult] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [face, setFace] = useState(20);
  const timerRef = useRef(null);

  const roll = useCallback(() => {
    if (!attack) return;
    clearInterval(timerRef.current);
    const next = rollAttack(attack);
    setResult(next);
    setRolling(true);
    setFace(rollDie(20));
    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      if (Date.now() - startedAt >= ROLL_DURATION_MS) {
        clearInterval(timerRef.current);
        setFace(next.d20);
        setRolling(false);
        return;
      }
      setFace(rollDie(20));
    }, TICK_MS);
  }, [attack]);

  /* Opening the sheet is the roll: the button was pressed to roll. */
  useEffect(() => {
    if (attack) roll();
    else {
      clearInterval(timerRef.current);
      setResult(null);
    }
  }, [attack, roll]);
  useEffect(() => () => clearInterval(timerRef.current), []);

  const open = !!attack;
  const settled = result && !rolling;
  const mood = settled && (result.natural20 ? 'is-natural20' : (result.natural1 ? 'is-natural1' : ''));

  return (
    <BottomSheet open={open} onClose={onClose} eyebrow={t('Attack roll')} title={attack?.name}>
      {/* Both, not just the result: on the render that closes the sheet the
          attack is already gone while the last result is still held, and the
          content reads attack.bonus — that crash took the whole page down. */}
      {attack && result && (
        <div className={['attack-roll', mood].filter(Boolean).join(' ')} aria-live="polite">
          <div className="attack-roll-hit">
            <span className={['attack-roll-d20', rolling ? 'is-rolling' : 'is-settled'].join(' ')}>
              {rolling ? face : result.d20}
            </span>
            <div className="attack-roll-hit-text">
              <span className="sh-eyebrow">{t('To hit')}</span>
              <span className="attack-roll-total sh-num">
                {settled ? result.total : '…'}
              </span>
              <span className="sh-faint attack-roll-sum">
                {settled ? `${result.d20} ${signed(attack.bonus).replace(/^([+-])/, '$1 ')}` : ''}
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
            </div>
          )}

          {settled && result.threat && result.confirm && (
            <div className="attack-roll-threat">
              <span className="sh-eyebrow attack-roll-threat-title">{t('Critical threat')}</span>
              <div className="attack-roll-line">
                <span>{t('Confirmation roll')}</span>
                <span className="sh-faint attack-roll-dice">
                  {`${result.confirm.d20} ${signed(attack.bonus).replace(/^([+-])/, '$1 ')}`}
                </span>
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
                  </span>
                  <span className="attack-roll-value sh-num">{result.critical.total}</span>
                </div>
              )}
            </div>
          )}

          <div className="attack-roll-actions">
            <Button variant="primary" icon="casino" onClick={roll} disabled={rolling}>{t('Roll again')}</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
