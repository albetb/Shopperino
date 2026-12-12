import { useEffect, useState } from 'react';
import { onSaveResult } from '../../lib/storage';
import Icon from './Icon';
import IconButton from './IconButton';
import { t } from '../../lib/i18n';
import '../../style/save_failed_banner.css';

/**
 * Says so when the app could not save. Everything still works for the rest of
 * the session — the state is in memory — but it will not survive a reload,
 * and that is worth knowing before the phone is put away.
 *
 * Shown on the first failed save, hidden again by the next one that works.
 * Dismissing it hides it until another save fails.
 */
export default function SaveFailedBanner() {
  const [failed, setFailed] = useState(false);

  useEffect(() => onSaveResult((ok) => setFailed(!ok)), []);

  if (!failed) return null;
  return (
    <div className="save-failed-banner" role="alert">
      <Icon name="warning" />
      <span className="save-failed-banner-text">
        <strong>{t('Could not save.')}</strong>{' '}
        {t("The browser's storage is full: your latest changes will be lost when the app is closed. Delete characters, shops or portraits you no longer use, then try again.")}
      </span>
      <IconButton icon="close" ghost size="sm" onClick={() => setFailed(false)} aria-label={t('Dismiss')} />
    </div>
  );
}
