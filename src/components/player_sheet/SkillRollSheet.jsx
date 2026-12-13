import { useCallback, useEffect, useRef, useState } from 'react';
import BottomSheet from '../common/BottomSheet';
import Button from '../common/Button';
import { rollCheck, rollDie } from '../../lib/dice';
import { t, tx } from '../../lib/i18n';
import '../../style/attack_roll.css';

/* Same scramble as the attack roll, so the two sheets feel like one die. */
const ROLL_DURATION_MS = 650;
const TICK_MS = 55;

const spacedBonus = (n) => (n >= 0 ? `+ ${n}` : `− ${Math.abs(n)}`);

/**
 * A skill check, rolled: d20 plus the skill's total, opened from the total on
 * the skills list. Opening the sheet is the roll.
 *
 * A natural 20 or 1 is not an automatic success or failure on a skill check
 * (rule notes, skills.md), so neither gets the attack sheet's glow.
 *
 * @param {object|null} check `{ name, bonus, untrained? }` — `untrained` marks
 *   a trained-only skill with no ranks. Null keeps the sheet closed.
 */
export default function SkillRollSheet({ check, onClose }) {
  const [result, setResult] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [face, setFace] = useState(20);
  const timerRef = useRef(null);

  const roll = useCallback(() => {
    if (!check) return;
    clearInterval(timerRef.current);
    setResult(rollCheck(check.bonus));
    setRolling(true);
    setFace(rollDie(20));
    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      if (Date.now() - startedAt >= ROLL_DURATION_MS) {
        clearInterval(timerRef.current);
        setRolling(false);
        return;
      }
      setFace(rollDie(20));
    }, TICK_MS);
  }, [check]);

  useEffect(() => {
    if (check) roll();
    else {
      clearInterval(timerRef.current);
      setResult(null);
    }
  }, [check, roll]);
  useEffect(() => () => clearInterval(timerRef.current), []);

  return (
    <BottomSheet open={!!check} onClose={onClose} eyebrow={t('Skill check')} title={check?.name}>
      {check && result && (
        <div className="attack-roll" aria-live="polite">
          <div className="attack-roll-block">
            <div className="attack-roll-hit">
              <span className={['attack-roll-d20', rolling ? 'is-rolling' : 'is-settled'].join(' ')}>
                {rolling ? face : result.d20}
              </span>
              <div className="attack-roll-hit-text">
                <span className="sh-eyebrow">{t('Result')}</span>
                <span className="attack-roll-total sh-num">{rolling ? '…' : result.total}</span>
                <span className="sh-faint attack-roll-sum">
                  {rolling ? '' : `${result.d20} ${spacedBonus(result.bonus)}`}
                </span>
              </div>
            </div>
            {check.untrained && (
              <p className="sh-faint attack-roll-note">
                {tx('{0} is trained only: without ranks it cannot be attempted.', check.name)}
              </p>
            )}
          </div>
          <div className="attack-roll-actions">
            <Button variant="primary" icon="casino" onClick={roll} disabled={rolling}>{t('Roll again')}</Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
