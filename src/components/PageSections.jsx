import editor from './markup/editor.html?raw';
import photoViewer from './markup/photoViewer.html?raw';
import themeControls from './markup/themeControls.html?raw';
import toast from './markup/toast.html?raw';
import RawMarkup from './RawMarkup.jsx';

export function EditorModal() {
  return <RawMarkup markup={editor} />;
}

export function PhotoViewer() {
  return <RawMarkup markup={photoViewer} />;
}

export function ToastNotification() {
  return <RawMarkup markup={toast} />;
}

export function ThemeAndMusicControls() {
  return <RawMarkup markup={themeControls} />;
}
