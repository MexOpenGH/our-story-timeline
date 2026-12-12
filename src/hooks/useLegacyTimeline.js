import { useEffect } from 'react';
import { initializeLegacyTimeline } from '../legacy/timeline.js';

export function useLegacyTimeline() {
  useEffect(() => initializeLegacyTimeline(), []);
}
