import type { VoidHandler } from "../types/ui.ts";

interface DetailScreenHeaderProps {
  title: string;
  onClose: VoidHandler;
  closeLabel?: string;
  subtitle?: string | undefined;
}

export default function DetailScreenHeader({
  title,
  onClose,
  closeLabel = "Закрыть",
  subtitle,
}: DetailScreenHeaderProps) {
  return (
    <header className="app__header app__header--compact">
      <div className="detail-header__titles">
        <h1 className="app__title app__title--detail">{title}</h1>
        {subtitle ? <p className="detail-header__subtitle">{subtitle}</p> : null}
      </div>
      <button className="close-button" type="button" onClick={onClose} aria-label={closeLabel}>
        ×
      </button>
    </header>
  );
}
