import { LibraryGallery } from '../studios/library/StudioCreations';
import './LibraryView.css';

export function LibraryView({ onOpenStudio }: { onOpenStudio?: () => void }) {
  return <LibraryGallery onOpenStudio={onOpenStudio}/>;
}
