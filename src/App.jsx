import {
  EditorModal,
  PhotoViewer,
  ThemeAndMusicControls,
  ToastNotification,
} from './components/PageSections.jsx';
import BackgroundEffects from './components/BackgroundEffects.jsx';
import AuthPanel from './components/AuthPanel.jsx';
import HeroSection from './components/HeroSection.jsx';
import PresentSection from './components/PresentSection.jsx';
import StickyHeader from './components/StickyHeader.jsx';
import TimelineSection from './components/TimelineSection.jsx';
import { useLegacyTimeline } from './hooks/useLegacyTimeline.js';

export default function App() {
  useLegacyTimeline();

  return (
    <>
      <BackgroundEffects />
      <AuthPanel />
      <StickyHeader />
      <HeroSection />
      <TimelineSection />
      <PresentSection />
      <EditorModal />
      <PhotoViewer />
      <ToastNotification />
      <ThemeAndMusicControls />
    </>
  );
}
