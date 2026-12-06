import { useLanguage } from '../context/LanguageContext';

export default function Loader({ text }) {
  const { t } = useLanguage();
  return (
    <div className="loader-wrap">
      <div className="spinner" />
      <span>{text || t('common.loading')}</span>
    </div>
  );
}
