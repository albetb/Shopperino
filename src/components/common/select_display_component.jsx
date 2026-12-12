import { t, tName } from '../../lib/i18n';
import '../../style/menu_cards.css';

/**
 * Reusable row: label + dropdown + magnifying-glass button.
 * Used for Race and Class selection on the Player sheet.
 * Parent is responsible for showing main-content cards when onOpenDisplay is called.
 *
 * @param {string} label - Row label (e.g. "Race", "Class"). Caller translates it.
 * @param {string[]} options - Dropdown options (e.g. race or class names, in English)
 * @param {string} [nameDomain] - names.json domain to translate each option through (e.g. "races")
 * @param {string} value - Current selected value (controlled)
 * @param {function(string): void} onSelect - Called when selection changes (dropdown or card Select)
 * @param {function(): void} onOpenDisplay - Called when magnifying glass is clicked; parent shows cards in main area
 * @param {boolean} [disableOpenButton] - When true, the magnifying glass is disabled (e.g. when that page is already open)
 */
const SelectDisplayComponent = ({
  label,
  options = [],
  nameDomain,
  value,
  onSelect,
  onOpenDisplay,
  disableOpenButton = false
}) => {
  const handleDropdownChange = (event) => {
    onSelect(event.target.value);
  };

  const handleMagnifyingGlassClick = () => {
    if (!disableOpenButton) onOpenDisplay?.();
  };

  return (
    <div className="card-side-div margin-top select-display-row">
      <label className="modern-label">{label}:</label>
      <select
        className="modern-dropdown small-long"
        value={value ?? ''}
        onChange={handleDropdownChange}
      >
        <option value="">—</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {nameDomain ? tName(nameDomain, opt) : opt}
          </option>
        ))}
      </select>
      <button
        type="button"
        title={t('View details')}
        className={`levels-button small${disableOpenButton ? ' opacity-50' : ''}`}
        onClick={handleMagnifyingGlassClick}
        disabled={disableOpenButton}
      >
        <span className="material-symbols-outlined">search</span>
      </button>
    </div>
  );
};

export default SelectDisplayComponent;
