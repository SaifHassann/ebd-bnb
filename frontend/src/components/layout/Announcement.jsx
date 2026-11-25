import { useConfig } from '../../context/ConfigContext.jsx';
export function Announcement() {
  const { announcement } = useConfig();
  return announcement?.enabled ? (
    <aside className="announcement" aria-label="Site announcement">
      {announcement.text}
    </aside>
  ) : null;
}
