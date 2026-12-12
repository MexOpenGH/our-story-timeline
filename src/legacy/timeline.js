import { DEFAULT_DATA } from '../data/defaultTimeline.js';
import { serializeState, serializeStateForComparison } from '../utils/historyStore.js';
// Exact Starting Timestamp: June 21, 2023 at 22:15:00
        const START_TIMESTAMP = new Date(2023, 5, 21, 22, 15, 0).getTime(); // Month is 0-indexed (5 = June)
        const STORAGE_KEY = 'anata_relationship_timeline_v1';
        const MUSIC_STORAGE_KEY = `${STORAGE_KEY}_music_library`;
        const MUSIC_PREFERENCES_ID = '__playlist_preferences__';
        const MUSIC_DOCK_STATE_KEY = `${STORAGE_KEY}_music_dock_state`;
        const MAX_SHARED_MUSIC_BYTES = 24 * 1024 * 1024;
        const PENDING_SHARED_SYNC_KEY = `${STORAGE_KEY}_pending_shared_sync`;
        const CARD_TILT_MIGRATION_KEY = `${STORAGE_KEY}_card_tilt_upright_v1`;
        const firebaseConfigured = Boolean(
            import.meta.env.VITE_FIREBASE_API_KEY
            && import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
            && import.meta.env.VITE_FIREBASE_PROJECT_ID
            && import.meta.env.VITE_FIREBASE_DATABASE_URL
            && import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
            && import.meta.env.VITE_FIREBASE_APP_ID
        );
        const COLOR_THEMES = {
            rose: { background: '#0D0B0A', surface: '#161210', accent: '#D8A48F', secondary: '#E6B88A', border: '#3B2E29' },
            ocean: { background: '#081116', surface: '#101F27', accent: '#78B7C9', secondary: '#A6DDE6', border: '#24404A' },
            lavender: { background: '#110E18', surface: '#1D1728', accent: '#B9A0D4', secondary: '#E1C5FF', border: '#3D3150' },
            forest: { background: '#0B130E', surface: '#142019', accent: '#91B99A', secondary: '#C7D9A5', border: '#2B4633' },
            sunset: { background: '#170D0D', surface: '#241513', accent: '#E88970', secondary: '#FFC27A', border: '#4D2924' }
        };
        const DEFAULT_CARD_TILT = 0;
        const IMAGE_ANGLE_LIMITS = { rotation: 15, skew: 12, cardTilt: 6 };
        // Preset labels and subtle per-photo angles are easy to customize here.
        const IMAGE_PRESETS = {
            clean: { label: 'Editorial', description: 'Tilted dark editorial card', rotationOffsets: [0, 0, 0], skewOffsets: [0, 0, 0] },
            dynamic: { label: 'Polaroid', description: 'Angled, layered photo collage', rotationOffsets: [-2, 2, -1], skewOffsets: [0, 0, 0] },
            framed: { label: 'Spotlight', description: 'Clean framed photo slots', rotationOffsets: [0, 0, 0], skewOffsets: [0, 0, 0] }
        };
        // Keep these palette tokens and font keys aligned with the on-card customizer.
        const STORY_CARD_DEFAULT_COLORS = {
            background: '#0D0B0A',
            surface: '#161210',
            border: '#3B2E29',
            accent: '#D8A48F',
            title: '#F4EFEA',
            body: '#C8BBAE'
        };
        const STORY_CARD_COLOR_VARIABLES = {
            background: '--story-card-background',
            surface: '--story-card-surface',
            border: '--story-card-border',
            accent: '--story-card-accent',
            title: '--story-card-title',
            body: '--story-card-body'
        };
        const STORY_CARD_FONTS = {
            heading: {
                editorial: '"Cormorant Garamond", "Noto Sans Lao", Georgia, serif',
                modern: '"Plus Jakarta Sans", "Noto Sans Lao", system-ui, sans-serif',
                classic: 'Georgia, "Times New Roman", "Noto Sans Lao", serif',
                notoLao: '"Noto Sans Lao", "Noto Sans", sans-serif'
            },
            body: {
                modern: '"Plus Jakarta Sans", "Noto Sans Lao", system-ui, sans-serif',
                editorial: '"Cormorant Garamond", "Noto Sans Lao", Georgia, serif',
                system: '"Noto Sans Lao", system-ui, sans-serif',
                notoLao: '"Noto Sans Lao", "Noto Sans", sans-serif'
            }
        };
        const STORY_CARD_COLOR_LABELS = {
            background: 'Card background',
            surface: 'Card surface',
            border: 'Border',
            accent: 'Accent / badge',
            title: 'Title',
            body: 'Body text'
        };
        const STORY_CARD_FONT_LABELS = {
            heading: { editorial: 'Editorial serif', modern: 'Modern sans-serif', classic: 'Classic serif', notoLao: 'Noto Sans Lao' },
            body: { modern: 'Clean sans-serif', editorial: 'Editorial serif', system: 'System sans-serif', notoLao: 'Noto Sans Lao' }
        };
        let storyCardFormSettings = { new: null, edit: null };
        let editorPreviewImages = { new: [], edit: [] };
        let editorPreviewVersion = { new: 0, edit: 0 };
        let editorPreviewPending = { new: false, edit: false };
        let editorModalCloseTimer = null;
        let storyAdminAccess = Boolean(window.__OUR_STORY_ADMIN__);

        function isStoryAdmin() {
            return storyAdminAccess;
        }

        function requireStoryAdmin() {
            if (isStoryAdmin()) return true;
            showToast('Sign in with the verified admin account to make changes');
            return false;
        }

        let photoViewerCloseTimer = null;
        let photoViewerClosing = false;
        let musicTracks = [];
        const storyCardDrafts = new Map();
        let sharedSaveTimer = null;
        let sharedSaveRevision = 0;
        let stopSharedTimeline = null;
        let applyingSharedState = false;
        let firebaseServicePromise = null;
        let videoDatabasePromise = null;
        let timelineObserver = null;


        let appState = loadState();
        let photoViewerState = null;

        function hasPendingSharedSync() {
            try {
                return localStorage.getItem(PENDING_SHARED_SYNC_KEY) === 'true';
            } catch (error) {
                console.warn('Could not check pending shared changes:', error);
                return false;
            }
        }

        function setPendingSharedSync(pending) {
            try {
                if (pending) localStorage.setItem(PENDING_SHARED_SYNC_KEY, 'true');
                else localStorage.removeItem(PENDING_SHARED_SYNC_KEY);
            } catch (error) {
                console.error('Could not track pending shared changes:', error);
            }
        }

        function migrateDefaultCardTilt(state) {
            try {
                if (localStorage.getItem(CARD_TILT_MIGRATION_KEY) === 'true') return false;
                let migrated = false;
                state.milestones.forEach(item => {
                    if (Number(item.cardTilt) === -2) {
                        item.cardTilt = 0;
                        migrated = true;
                    }
                });
                localStorage.setItem(CARD_TILT_MIGRATION_KEY, 'true');
                return migrated;
            } catch (error) {
                console.warn('Could not update the default card tilt:', error);
                return false;
            }
        }

        function loadState() {
            try {
                const saved = localStorage.getItem(STORAGE_KEY);
                if (!saved) return JSON.parse(JSON.stringify(DEFAULT_DATA));

                const parsed = JSON.parse(saved);
                if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.milestones)) {
                    throw new Error('Saved timeline data has an invalid format.');
                }
                return {
                    ...JSON.parse(JSON.stringify(DEFAULT_DATA)),
                    ...parsed,
                    milestones: parsed.milestones
                };
            } catch (error) {
                console.warn('Could not restore timeline data:', error);
                try {
                    localStorage.removeItem(STORAGE_KEY);
                } catch (cleanupError) {
                    console.warn('Could not clear invalid timeline data:', cleanupError);
                }
                return JSON.parse(JSON.stringify(DEFAULT_DATA));
            }
        }

        function saveState() {
            const savedLocally = saveLocalState();
            if (!firebaseConfigured || applyingSharedState || !isStoryAdmin()) return;

            if (savedLocally) setPendingSharedSync(true);
            sharedSaveRevision += 1;
            const revision = sharedSaveRevision;
            if (sharedSaveTimer) clearTimeout(sharedSaveTimer);
            sharedSaveTimer = window.setTimeout(() => {
                sharedSaveTimer = null;
                publishSharedState(revision).catch(error => {
                    console.error('Could not sync timeline to Firebase:', error);
                    showToast('Could not sync changes to the shared website');
                });
            }, 600);
        }

        function saveLocalState() {
            try {
                localStorage.setItem(STORAGE_KEY, serializeState(appState));
                return true;
            } catch (error) {
                console.error('Could not save timeline data:', error);
                if (typeof showToast === 'function') {
                    showToast('Could not save changes in this browser');
                }
                return false;
            }
        }

        function getFirebaseService() {
            if (!firebaseServicePromise) {
                firebaseServicePromise = import('../services/firebase.js');
            }
            return firebaseServicePromise;
        }

        async function prepareSharedMedia(media) {
            if (!media || typeof media !== 'object' || media.type !== 'video') return media;

            if (media.embeddedData) {
                return {
                    ...media,
                    sharedId: media.sharedId || media.videoId || crypto.randomUUID()
                };
            }
            const video = media.videoId ? await getStoredVideo(media.videoId) : null;
            if (!video) throw new Error(`Could not load ${media.name || 'a video'} for sharing.`);
            return {
                type: 'video',
                sharedId: media.sharedId || media.videoId,
                embeddedData: await readBlobAsDataUrl(video),
                name: media.name || 'Video'
            };
        }

        async function publishSharedState(revision) {
            const nextState = JSON.parse(serializeState(appState));
            for (const milestone of nextState.milestones || []) {
                if (Array.isArray(milestone.images)) {
                    milestone.images = await Promise.all(milestone.images.map(prepareSharedMedia));
                }
                if (milestone.image) {
                    milestone.image = await prepareSharedMedia(milestone.image);
                }
            }
            if (revision !== sharedSaveRevision) return;

            await getFirebaseService().then(service => service.saveSharedTimeline(nextState));
            if (revision !== sharedSaveRevision) return;

            setPendingSharedSync(false);
            appState = nextState;
            await hydrateSavedVideos();
            saveLocalState();
            renderTimeline();
        }

        function applySharedState(state) {
            if (!state || hasPendingSharedSync() || serializeStateForComparison(state) === serializeStateForComparison(appState)) return;
            if (sharedSaveTimer) {
                clearTimeout(sharedSaveTimer);
                sharedSaveTimer = null;
            }
            sharedSaveRevision += 1;
            applyingSharedState = true;
            appState = {
                ...JSON.parse(JSON.stringify(DEFAULT_DATA)),
                ...state,
                milestones: state.milestones
            };
            saveLocalState();
            hydrateSavedVideos().then(() => {
                renderTimeline();
                renderManageList();
            }).catch(error => {
                console.error('Could not apply shared timeline:', error);
                showToast('Could not load shared changes');
            }).finally(() => {
                applyingSharedState = false;
            });
        }

        function openVideoDatabase() {
            if (!window.indexedDB) return Promise.reject(new Error('Video storage is not available in this browser.'));
            if (videoDatabasePromise) return videoDatabasePromise;

            videoDatabasePromise = new Promise((resolve, reject) => {
                const request = indexedDB.open('our-timeline-media', 2);
                request.onupgradeneeded = () => {
                    if (!request.result.objectStoreNames.contains('videos')) {
                        request.result.createObjectStore('videos');
                    }
                    if (!request.result.objectStoreNames.contains('music')) {
                        request.result.createObjectStore('music');
                    }
                };
                request.onsuccess = () => {
                    const database = request.result;
                    database.onversionchange = () => {
                        database.close();
                        videoDatabasePromise = null;
                    };
                    resolve(database);
                };
                request.onerror = () => reject(request.error || new Error('Could not open video storage.'));
            }).catch(error => {
                videoDatabasePromise = null;
                throw error;
            });
            return videoDatabasePromise;
        }

        function storeVideoFile(file) {
            return openVideoDatabase().then(database => new Promise((resolve, reject) => {
                const id = `video_${Date.now()}_${Math.random().toString(36).slice(2)}`;
                const transaction = database.transaction('videos', 'readwrite');
                transaction.objectStore('videos').put(file, id);
                transaction.oncomplete = () => resolve(id);
                transaction.onerror = () => reject(transaction.error || new Error('Could not save the selected video.'));
                transaction.onabort = () => reject(transaction.error || new Error('Saving the selected video was cancelled.'));
            }));
        }

        function getStoredVideo(id) {
            return openVideoDatabase().then(database => new Promise((resolve, reject) => {
                const request = database.transaction('videos', 'readonly').objectStore('videos').get(id);
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error || new Error('Could not load a saved video.'));
            }));
        }

        function storeMusicFile(file, id = `music_${Date.now()}_${Math.random().toString(36).slice(2)}`) {
            return openVideoDatabase().then(database => new Promise((resolve, reject) => {
                const transaction = database.transaction('music', 'readwrite');
                transaction.objectStore('music').put(file, id);
                transaction.oncomplete = () => resolve(id);
                transaction.onerror = () => reject(transaction.error || new Error('Could not save this music file.'));
                transaction.onabort = () => reject(transaction.error || new Error('Saving this music file was cancelled.'));
            }));
        }

        function getStoredMusicFile(id) {
            return openVideoDatabase().then(database => new Promise((resolve, reject) => {
                const request = database.transaction('music', 'readonly').objectStore('music').get(id);
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error || new Error('Could not load a saved music file.'));
            }));
        }

        function getStoredMusicPreferences() {
            return openVideoDatabase().then(database => new Promise((resolve, reject) => {
                const request = database.transaction('music', 'readonly').objectStore('music').get(MUSIC_PREFERENCES_ID);
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error || new Error('Could not load saved music settings.'));
            }));
        }

        function deleteStoredMusicFile(id) {
            return openVideoDatabase().then(database => new Promise((resolve, reject) => {
                const transaction = database.transaction('music', 'readwrite');
                transaction.objectStore('music').delete(id);
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error || new Error('Could not remove this music file.'));
                transaction.onabort = () => reject(transaction.error || new Error('Removing this music file was cancelled.'));
            }));
        }

        function readBlobAsDataUrl(blob) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onerror = () => reject(reader.error || new Error('Could not prepare a video for export.'));
                reader.onload = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            });
        }

        async function hydrateSavedVideos() {
            let missingVideo = false;
            let importedVideo = false;
            for (const milestone of appState.milestones || []) {
                if (!Array.isArray(milestone.images)) continue;
                const hydrated = [];
                for (const media of milestone.images) {
                    if (!media || media.type !== 'video' || (!media.videoId && !media.embeddedData)) {
                        hydrated.push(media);
                        continue;
                    }
                    try {
                        const blob = media.embeddedData
                            ? await fetch(media.embeddedData).then(response => response.blob())
                            : await getStoredVideo(media.videoId);
                        if (!blob) {
                            missingVideo = true;
                            continue;
                        }
                        const videoId = media.videoId || await storeVideoFile(blob);
                        hydrated.push({
                            ...media,
                            type: 'video',
                            sharedId: media.sharedId || media.videoId,
                            videoId,
                            name: media.name || 'Video',
                            src: URL.createObjectURL(blob)
                        });
                        importedVideo = importedVideo || Boolean(media.embeddedData);
                    } catch (error) {
                        console.error('Could not load a saved video:', error);
                        missingVideo = true;
                    }
                }
                milestone.images = hydrated;
            }
            if (importedVideo) saveLocalState();
            if (missingVideo) showToast('Some saved videos could not be loaded');
        }

        function setTheme(themeKey, persist = true) {
            if (persist && !requireStoryAdmin()) return;
            const theme = COLOR_THEMES[themeKey];
            if (!theme) return;

            const root = document.documentElement;
            root.style.setProperty('--theme-page-bg', theme.background);
            root.style.setProperty('--theme-surface', theme.surface);
            root.style.setProperty('--theme-accent', theme.accent);
            root.style.setProperty('--theme-secondary', theme.secondary);
            root.style.setProperty('--story-page-bg', theme.background);
            root.style.setProperty('--story-card-surface', theme.surface);
            root.style.setProperty('--story-card-border', theme.border);
            root.style.setProperty('--story-card-accent', theme.accent);
            document.body.dataset.theme = themeKey;
            document.querySelector('#themePicker summary .theme-swatch').style.backgroundColor = theme.accent;
            document.querySelectorAll('[data-theme-option]').forEach(button => {
                const isActive = button.dataset.themeOption === themeKey;
                button.setAttribute('aria-pressed', String(isActive));
                button.style.setProperty('color', isActive ? theme.accent : '#F4EFEA', 'important');
                button.style.borderColor = isActive ? theme.accent : 'transparent';
            });

            if (persist) {
                appState.theme = themeKey;
                saveState();
            }
        }

        function updateMusicButton(isPlaying) {
            const button = document.getElementById('musicToggleButton');
            button.textContent = isPlaying ? 'Pause' : 'Play';
            button.setAttribute('aria-label', `${isPlaying ? 'Pause' : 'Play'} background music`);
        }

        function saveMusicDockState(dock) {
            try {
                localStorage.setItem(MUSIC_DOCK_STATE_KEY, JSON.stringify({
                    left: Number.parseFloat(dock.style.left),
                    top: Number.parseFloat(dock.style.top),
                    collapsed: dock.classList.contains('is-collapsed')
                }));
            } catch (error) {
                console.warn('Could not save music player position:', error);
            }
        }

        function setMusicDockCollapsed(dock, collapsed) {
            const button = document.getElementById('musicDockCollapseButton');
            dock.classList.toggle('is-collapsed', collapsed);
            button.textContent = collapsed ? '+' : '−';
            button.setAttribute('aria-expanded', String(!collapsed));
            button.setAttribute('aria-label', collapsed ? 'Expand music player' : 'Minimize music player');
            button.title = collapsed ? 'Expand music player' : 'Minimize music player';
            saveMusicDockState(dock);
            if (window.matchMedia('(max-width: 640px)').matches) {
                requestAnimationFrame(() => {
                    const rect = dock.getBoundingClientRect();
                    const margin = 12;
                    const left = Math.max(margin, Math.min(window.innerWidth - rect.width - margin, rect.left));
                    const top = Math.max(margin, Math.min(window.innerHeight - rect.height - margin, rect.top));
                    dock.style.left = `${left}px`;
                    dock.style.top = `${top}px`;
                    dock.style.right = 'auto';
                    dock.style.bottom = 'auto';
                    saveMusicDockState(dock);
                });
            }
        }

        function toggleMusicDockCollapsed() {
            const dock = document.getElementById('musicDock');
            if (!dock) return;
            setMusicDockCollapsed(dock, !dock.classList.contains('is-collapsed'));
        }

        function initializeMusicDock() {
            const dock = document.getElementById('musicDock');
            const handle = document.getElementById('musicDockDragHandle');
            if (!dock || !handle) return () => {};
            let drag = null;

            const isMobile = () => window.matchMedia('(max-width: 640px)').matches;
            const clampPosition = (left, top) => {
                const rect = dock.getBoundingClientRect();
                const margin = 12;
                return {
                    left: Math.max(margin, Math.min(window.innerWidth - rect.width - margin, left)),
                    top: Math.max(margin, Math.min(window.innerHeight - rect.height - margin, top))
                };
            };
            const applyPosition = (left, top) => {
                const position = clampPosition(left, top);
                dock.style.left = `${position.left}px`;
                dock.style.top = `${position.top}px`;
                dock.style.right = 'auto';
                dock.style.bottom = 'auto';
            };
            const snapToNearestCorner = () => {
                const rect = dock.getBoundingClientRect();
                const margin = 12;
                const right = Math.max(margin, window.innerWidth - rect.width - margin);
                const bottom = Math.max(margin, window.innerHeight - rect.height - margin);
                const corners = [
                    { left: margin, top: margin },
                    { left: right, top: margin },
                    { left: margin, top: bottom },
                    { left: right, top: bottom }
                ];
                const nearest = corners.reduce((best, corner) => {
                    const distance = Math.hypot(rect.left - corner.left, rect.top - corner.top);
                    return distance < best.distance ? { ...corner, distance } : best;
                }, { ...corners[0], distance: Infinity });
                applyPosition(nearest.left, nearest.top);
                saveMusicDockState(dock);
            };
            const onPointerDown = event => {
                if (!isMobile() || (event.button !== undefined && event.button !== 0)) return;
                const rect = dock.getBoundingClientRect();
                drag = {
                    pointerId: event.pointerId,
                    startX: event.clientX,
                    startY: event.clientY,
                    left: rect.left,
                    top: rect.top,
                    moved: false
                };
                handle.setPointerCapture(event.pointerId);
                event.preventDefault();
            };
            const onPointerMove = event => {
                if (!drag || event.pointerId !== drag.pointerId) return;
                const deltaX = event.clientX - drag.startX;
                const deltaY = event.clientY - drag.startY;
                if (!drag.moved && Math.hypot(deltaX, deltaY) < 5) return;
                drag.moved = true;
                event.preventDefault();
                applyPosition(drag.left + deltaX, drag.top + deltaY);
            };
            const onPointerUp = event => {
                if (!drag || event.pointerId !== drag.pointerId) return;
                const wasDragged = drag.moved;
                drag = null;
                if (wasDragged) snapToNearestCorner();
            };
            const onKeyDown = event => {
                const moves = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
                const move = moves[event.key];
                if (!isMobile() || !move) return;
                event.preventDefault();
                const rect = dock.getBoundingClientRect();
                applyPosition(rect.left + move[0], rect.top + move[1]);
                saveMusicDockState(dock);
            };
            const onResize = () => {
                if (!isMobile()) {
                    dock.style.left = '';
                    dock.style.top = '';
                    dock.style.right = '';
                    dock.style.bottom = '';
                    return;
                }
                if (dock.style.left && dock.style.top) {
                    const rect = dock.getBoundingClientRect();
                    applyPosition(rect.left, rect.top);
                    saveMusicDockState(dock);
                }
            };

            try {
                const saved = JSON.parse(localStorage.getItem(MUSIC_DOCK_STATE_KEY) || 'null');
                if (saved?.collapsed) {
                    dock.classList.add('is-collapsed');
                    const collapseButton = document.getElementById('musicDockCollapseButton');
                    collapseButton.textContent = '+';
                    collapseButton.setAttribute('aria-expanded', 'false');
                    collapseButton.setAttribute('aria-label', 'Expand music player');
                    collapseButton.title = 'Expand music player';
                }
                if (isMobile() && Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
                    requestAnimationFrame(() => {
                        applyPosition(saved.left, saved.top);
                        saveMusicDockState(dock);
                    });
                }
            } catch (error) {
                console.warn('Could not restore music player position:', error);
            }

            handle.addEventListener('pointerdown', onPointerDown);
            handle.addEventListener('pointermove', onPointerMove);
            handle.addEventListener('pointerup', onPointerUp);
            handle.addEventListener('pointercancel', onPointerUp);
            handle.addEventListener('keydown', onKeyDown);
            window.addEventListener('resize', onResize);
            return () => {
                handle.removeEventListener('pointerdown', onPointerDown);
                handle.removeEventListener('pointermove', onPointerMove);
                handle.removeEventListener('pointerup', onPointerUp);
                handle.removeEventListener('pointercancel', onPointerUp);
                handle.removeEventListener('keydown', onKeyDown);
                window.removeEventListener('resize', onResize);
            };
        }

        async function saveMusicPreferences() {
            const audio = document.getElementById('backgroundMusic');
            const volume = Number(document.getElementById('musicVolume').value);
            try {
                const preferences = {
                    tracks: musicTracks.map(({ id, name, remote }) => ({ id, name, ...(remote ? { remote: true } : {}) })),
                    selectedTrackId: audio.dataset.trackId || '',
                    volume
                };
                const database = await openVideoDatabase();
                await new Promise((resolve, reject) => {
                    const transaction = database.transaction('music', 'readwrite');
                    transaction.objectStore('music').put(preferences, MUSIC_PREFERENCES_ID);
                    transaction.oncomplete = resolve;
                    transaction.onerror = () => reject(transaction.error || new Error('Could not save the music playlist.'));
                    transaction.onabort = () => reject(transaction.error || new Error('Saving the music playlist was cancelled.'));
                });
                return true;
            } catch (error) {
                console.error('Could not save the music playlist:', error);
                showToast('Could not save the music playlist in this browser');
                return false;
            }
        }

        async function restoreMusicLibrary() {
            const audio = document.getElementById('backgroundMusic');
            const volumeInput = document.getElementById('musicVolume');
            document.getElementById('musicPlayerNote').textContent = firebaseConfigured
                ? 'Shared with everyone through Firebase Realtime Database'
                : 'Music is saved in this browser';
            audio.volume = Number(volumeInput.value);
            let saved;
            let migrateLegacyPreferences = false;
            try {
                saved = await getStoredMusicPreferences();
                if (!saved) {
                    const raw = localStorage.getItem(MUSIC_STORAGE_KEY);
                    saved = raw ? JSON.parse(raw) : null;
                    migrateLegacyPreferences = Boolean(saved);
                }
            } catch (error) {
                console.error('Could not read the saved music playlist:', error);
                showToast('Could not read the saved music playlist');
            }

            if (!saved || !Array.isArray(saved.tracks)) saved = { tracks: [], selectedTrackId: '', volume: volumeInput.value };

            let missingTrack = false;
            let storageError = false;
            for (const savedTrack of saved.tracks) {
                if (!savedTrack || typeof savedTrack.id !== 'string' || typeof savedTrack.name !== 'string') {
                    missingTrack = true;
                    continue;
                }
                try {
                    const file = await getStoredMusicFile(savedTrack.id);
                    if (!file) {
                        missingTrack = true;
                        continue;
                    }
                    musicTracks.push({
                        id: savedTrack.id,
                        name: savedTrack.name,
                        url: URL.createObjectURL(file),
                        ...(savedTrack.remote ? { remote: true } : {})
                    });
                } catch (error) {
                    console.error('Could not restore a saved music file:', error);
                    storageError = true;
                    missingTrack = true;
                }
            }

            if (firebaseConfigured) {
                try {
                    const service = await getFirebaseService();
                    const sharedTracks = await service.loadSharedMusicTracks();
                    sharedTracks.forEach(sharedTrack => {
                        const localTrack = musicTracks.find(track => track.id === sharedTrack.id);
                        if (localTrack) Object.assign(localTrack, { remote: true });
                        else musicTracks.push(sharedTrack);
                    });
                } catch (error) {
                    console.error('Could not load the shared music playlist:', error);
                    const permissionDenied = /permission_denied|permission denied/i.test(error?.message || '');
                    showToast(permissionDenied
                        ? 'Firebase denied music access. Publish database.rules.json in Firebase Realtime Database → Rules.'
                        : `Could not load music from Firebase: ${error?.message || 'check your connection and database rules'}`);
                }
            }

            const volume = Number(saved.volume);
            if (Number.isFinite(volume)) {
                volumeInput.value = String(Math.min(1, Math.max(0, volume)));
            }
            audio.volume = Number(volumeInput.value);

            const selectedTrack = musicTracks.find(track => track.id === saved.selectedTrackId);
            if (selectedTrack) {
                audio.dataset.trackId = selectedTrack.id;
                if (selectedTrack.url) {
                    audio.src = selectedTrack.url;
                    audio.load();
                } else {
                    audio.removeAttribute('src');
                }
                document.getElementById('musicTrackName').textContent = selectedTrack.name;
                document.getElementById('musicToggleButton').disabled = false;
            }
            renderMusicTrackList();

            if (missingTrack) {
                if (storageError) {
                    showToast('Could not access saved music storage; reload and try again');
                } else {
                    showToast('Some saved music was unavailable; add those tracks again');
                    await saveMusicPreferences();
                }
            }
            if (migrateLegacyPreferences) await saveMusicPreferences();
        }

        async function playBackgroundMusic() {
            const audio = document.getElementById('backgroundMusic');
            try {
                const selectedTrackId = audio.dataset.trackId;
                const selectedTrack = musicTracks.find(track => track.id === selectedTrackId);
                if (selectedTrack?.remote && !selectedTrack.url) {
                    const service = await getFirebaseService();
                    selectedTrack.url = await service.loadSharedMusicFile(selectedTrack.id);
                    if (!selectedTrack.url) throw new Error('This track is missing from Firebase Realtime Database.');
                    audio.src = selectedTrack.url;
                    audio.load();
                }
                await audio.play();
            } catch (error) {
                console.warn('Could not play selected background music:', error);
                showToast(error.message || 'Could not play this audio file');
            }
        }

        async function loadBackgroundMusic(event) {
            if (!requireStoryAdmin()) return;
            const input = event.target;
            const files = Array.from(input.files || []);
            const validFiles = files.filter(file => !file.type || file.type.startsWith('audio/'));
            if (!validFiles.length) {
                showToast('Choose supported audio files');
                input.value = '';
                return;
            }

            let lastAddedTrackId = '';
            let failedCount = 0;
            const failureMessages = [];
            for (const file of validFiles) {
                const id = `music_${Date.now()}_${Math.random().toString(36).slice(2)}`;
                let savedLocally = false;
                let localSaveError = null;
                let sharedTrack = null;
                let cloudSaveError = null;
                try {
                    await storeMusicFile(file, id);
                    savedLocally = true;
                } catch (error) {
                    localSaveError = error;
                    console.error('Could not cache a music file on this device:', error);
                }
                if (firebaseConfigured) {
                    if (file.size > MAX_SHARED_MUSIC_BYTES) {
                        cloudSaveError = new Error('Music files must be 24 MB or smaller for Firebase Realtime Database.');
                    } else {
                        try {
                            const service = await getFirebaseService();
                            sharedTrack = await service.uploadSharedMusicTrack(id, file, file.name);
                        } catch (error) {
                            cloudSaveError = error;
                            console.error('Could not upload a music file to Firebase Realtime Database:', error);
                        }
                    }
                }
                if (savedLocally || sharedTrack) {
                    musicTracks.push({
                        id,
                        name: file.name,
                        url: URL.createObjectURL(file),
                        ...(sharedTrack ? { remote: true } : {})
                    });
                    lastAddedTrackId = id;
                } else {
                    failedCount += 1;
                }
                if (firebaseConfigured && !sharedTrack && cloudSaveError) {
                    const reason = /permission|denied/i.test(`${cloudSaveError.code || ''} ${cloudSaveError.message || ''}`)
                        ? 'Firebase denied the upload. Publish the latest database.rules.json in Realtime Database → Rules.'
                        : cloudSaveError.message || 'Firebase Realtime Database upload failed.';
                    failureMessages.push(savedLocally ? `Saved on this device only. ${reason}` : reason);
                } else if (!savedLocally && localSaveError) {
                    failureMessages.push(localSaveError.message || 'Browser storage is full or unavailable.');
                }
            }
            input.value = '';
            renderMusicTrackList();
            if (lastAddedTrackId) selectMusicTrack(lastAddedTrackId);
            if (failureMessages.length) showToast(failureMessages[0]);
            else if (failedCount) showToast('Could not save the selected music');
        }

        function renderMusicTrackList() {
            const list = document.getElementById('musicTrackList');
            if (!list) return;
            const selectedTrackId = document.getElementById('backgroundMusic').dataset.trackId || '';
            const count = document.getElementById('musicTrackCount');
            count.textContent = `${musicTracks.length} ${musicTracks.length === 1 ? 'track' : 'tracks'}`;
            document.getElementById('musicRemoveTrackButton').disabled = !selectedTrackId;
            list.replaceChildren();

            if (!musicTracks.length) {
                const emptyState = document.createElement('p');
                emptyState.className = 'music-track-empty';
                emptyState.textContent = 'Your playlist is empty. Add a song to get started.';
                list.append(emptyState);
                return;
            }

            musicTracks.forEach(track => {
                const isSelected = track.id === selectedTrackId;
                const button = document.createElement('button');
                button.type = 'button';
                button.className = `music-track-option${isSelected ? ' is-active' : ''}`;
                button.setAttribute('aria-pressed', String(isSelected));
                button.setAttribute('aria-label', `${isSelected ? 'Selected' : 'Play'} ${track.name}`);
                button.addEventListener('click', () => selectMusicTrack(track.id));

                const icon = document.createElement('span');
                icon.className = 'music-track-option__icon';
                icon.setAttribute('aria-hidden', 'true');
                icon.textContent = isSelected ? '♫' : '▶';
                const name = document.createElement('span');
                name.className = 'music-track-option__name';
                name.textContent = track.name;
                const status = document.createElement('span');
                status.className = 'music-track-option__status';
                status.textContent = isSelected ? 'Selected' : 'Play';
                button.append(icon, name, status);
                list.append(button);
            });
        }

        async function selectMusicTrack(trackId) {
            const audio = document.getElementById('backgroundMusic');
            const track = musicTracks.find(item => item.id === trackId);
            if (!track) {
                audio.pause();
                audio.removeAttribute('src');
                audio.load();
                delete audio.dataset.trackId;
                document.getElementById('musicTrackName').textContent = 'Choose a song to begin';
                document.getElementById('musicToggleButton').disabled = true;
                renderMusicTrackList();
                saveMusicPreferences();
                return;
            }

            audio.dataset.trackId = track.id;
            if (track.url) audio.src = track.url;
            else audio.removeAttribute('src');
            audio.volume = Number(document.getElementById('musicVolume').value);
            document.getElementById('musicTrackName').textContent = track.name;
            document.getElementById('musicToggleButton').disabled = false;
            renderMusicTrackList();
            saveMusicPreferences();
            audio.load();
            playBackgroundMusic();
        }

        async function removeCurrentMusicTrack() {
            if (!requireStoryAdmin()) return;
            const audio = document.getElementById('backgroundMusic');
            const trackId = audio.dataset.trackId;
            const index = musicTracks.findIndex(track => track.id === trackId);
            if (index === -1) return;
            const [track] = musicTracks.splice(index, 1);
            try {
                if (track.remote && firebaseConfigured) {
                    const service = await getFirebaseService();
                    await service.deleteSharedMusicTrack(track.id);
                }
                await deleteStoredMusicFile(track.id);
            } catch (error) {
                musicTracks.splice(index, 0, track);
                console.error('Could not remove the selected music:', error);
                showToast('Could not remove this music track');
                return;
            }
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            delete audio.dataset.trackId;
            document.getElementById('musicTrackName').textContent = 'Choose a song to begin';
            document.getElementById('musicToggleButton').disabled = true;
            if (track.url?.startsWith('blob:')) URL.revokeObjectURL(track.url);
            renderMusicTrackList();
            saveMusicPreferences();
            showToast('Music track removed');
        }

        function toggleBackgroundMusic() {
            const audio = document.getElementById('backgroundMusic');
            if (audio.paused) {
                playBackgroundMusic();
            } else {
                audio.pause();
            }
        }

        function setMusicVolume(value) {
            const volume = Math.min(1, Math.max(0, Number(value)));
            document.getElementById('backgroundMusic').volume = volume;
            saveMusicPreferences();
        }

        function updateRangeProgress(input) {
            const min = Number(input.min) || 0;
            const max = Number(input.max) || 100;
            const value = Number(input.value);
            const progress = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
            input.style.setProperty('--range-progress', `${progress}%`);
        }

        function syncRangeProgress(root = document) {
            root.querySelectorAll('input[type="range"]').forEach(updateRangeProgress);
        }

        // =================================================================
        // 1. REAL-TIME LIVE COUNTER SINCE 2023/06/21 22:15:00
        // =================================================================
        function updateLiveTimers() {
            const now = new Date();
            const diffMs = Math.max(0, now.getTime() - START_TIMESTAMP);

            // Calculate exact calendar years + remaining days, hours, minutes, seconds
            const start = new Date(START_TIMESTAMP);
            let years = now.getFullYear() - start.getFullYear();
            let anniversaryThisYear = new Date(
                now.getFullYear(),
                start.getMonth(),
                start.getDate(),
                start.getHours(),
                start.getMinutes(),
                start.getSeconds()
            );

            if (now < anniversaryThisYear) {
                years--;
                anniversaryThisYear = new Date(
                    now.getFullYear() - 1,
                    start.getMonth(),
                    start.getDate(),
                    start.getHours(),
                    start.getMinutes(),
                    start.getSeconds()
                );
            }

            const remainderMs = Math.max(0, now.getTime() - anniversaryThisYear.getTime());
            const totalSeconds = Math.floor(remainderMs / 1000);
            const days = Math.floor(totalSeconds / (3600 * 24));
            const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;

            document.getElementById('countYears').textContent = years;
            document.getElementById('countDays').textContent = days;
            document.getElementById('countHours').textContent = String(hours).padStart(2, '0');
            document.getElementById('countMinutes').textContent = String(minutes).padStart(2, '0');
            document.getElementById('countSeconds').textContent = String(seconds).padStart(2, '0');

            // Update Present Section Live Clock
            const pad = (n) => String(n).padStart(2, '0');
            const formattedNow = `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} — ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
            document.getElementById('liveNowClock').textContent = formattedNow;
        }

        // =================================================================
        // 2. ARTISTIC SVG / ATMOSPHERIC FRAME GENERATOR (Zero Broken Images)
        // =================================================================
        function renderAtmosphericArt(motif) {
            switch (motif) {
                case 'solstice':
                    return `
                        <svg class="w-full h-full opacity-75" viewBox="0 0 400 260" fill="none">
                            <circle cx="200" cy="130" r="68" stroke="#D8A48F" stroke-width="1" stroke-dasharray="3 5"/>
                            <circle cx="200" cy="130" r="42" fill="url(#sunGrad)" fill-opacity="0.35"/>
                            <line x1="60" y1="130" x2="340" y2="130" stroke="#F4EFEA" stroke-opacity="0.2" stroke-width="1"/>
                            <text x="200" y="225" text-anchor="middle" fill="#D8A48F" font-family="serif" font-style="italic" font-size="13" letter-spacing="3">22 : 15 — SUMMER SOLSTICE</text>
                            <defs>
                                <radialGradient id="sunGrad">
                                    <stop offset="0%" stop-color="#E6B88A"/>
                                    <stop offset="100%" stop-color="#D8A48F" stop-opacity="0"/>
                                </radialGradient>
                            </defs>
                        </svg>`;
                case 'stars':
                    return `
                        <svg class="w-full h-full opacity-80" viewBox="0 0 400 260" fill="none">
                            <path d="M90 170 Q 200 70 310 150" stroke="#D8A48F" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="4 4"/>
                            <circle cx="115" cy="148" r="3" fill="#E6B88A"/>
                            <circle cx="175" cy="108" r="4" fill="#F4EFEA"/>
                            <circle cx="245" cy="112" r="2.5" fill="#D8A48F"/>
                            <circle cx="295" cy="142" r="3.5" fill="#E6B88A"/>
                            <text x="200" y="225" text-anchor="middle" fill="#C8BBAE" font-family="serif" font-style="italic" font-size="13" letter-spacing="3">MIDNIGHT DRIVE</text>
                        </svg>`;
                case 'rings':
                    return `
                        <svg class="w-full h-full opacity-80" viewBox="0 0 400 260" fill="none">
                            <circle cx="175" cy="125" r="54" stroke="#D8A48F" stroke-width="1.2"/>
                            <circle cx="225" cy="125" r="54" stroke="#E6B88A" stroke-width="1.2"/>
                            <text x="200" y="225" text-anchor="middle" fill="#D8A48F" font-family="serif" font-style="italic" font-size="13" letter-spacing="3">365 ORBITS TOGETHER</text>
                        </svg>`;
                case 'horizon':
                    return `
                        <svg class="w-full h-full opacity-80" viewBox="0 0 400 260" fill="none">
                            <path d="M130 145 A 70 70 0 0 1 270 145" stroke="#E6B88A" stroke-width="1.5"/>
                            <line x1="70" y1="145" x2="330" y2="145" stroke="#D8A48F" stroke-width="1"/>
                            <line x1="110" y1="162" x2="290" y2="162" stroke="#F4EFEA" stroke-opacity="0.25" stroke-width="1"/>
                            <line x1="145" y1="178" x2="255" y2="178" stroke="#F4EFEA" stroke-opacity="0.15" stroke-width="1"/>
                            <text x="200" y="225" text-anchor="middle" fill="#E6B88A" font-family="serif" font-style="italic" font-size="13" letter-spacing="3">GOLDEN HOUR</text>
                        </svg>`;
                default:
                    return `
                        <svg class="w-full h-full opacity-80" viewBox="0 0 400 260" fill="none">
                            <polygon points="200,65 255,130 200,195 145,130" stroke="#D8A48F" stroke-width="1"/>
                            <circle cx="200" cy="130" r="6" fill="#E6B88A"/>
                            <text x="200" y="225" text-anchor="middle" fill="#C8BBAE" font-family="serif" font-style="italic" font-size="13" letter-spacing="3">OUR CONTINUING STORY</text>
                        </svg>`;
            }
        }

        function getMilestoneImages(item) {
            if (Array.isArray(item.images) && item.images.length) {
                return item.images.filter(image => typeof image === 'string' && image
                    || image && image.type === 'video' && (image.videoId || image.embeddedData));
            }
            return item.image ? [item.image] : [];
        }

        function normalizeImageSettings(item = {}) {
            const legacyStyle = item.galleryStyle === 'feature' ? 'framed' : 'clean';
            const style = Object.prototype.hasOwnProperty.call(IMAGE_PRESETS, item.galleryStyle)
                ? item.galleryStyle
                : legacyStyle;
            const clampAngle = (value, limit) => {
                const angle = Number(value);
                return Number.isFinite(angle) ? Math.max(-limit, Math.min(limit, angle)) : 0;
            };

            return {
                galleryStyle: style,
                orientation: item.imageOrientation === 'portrait' ? 'portrait' : 'landscape',
                rotation: clampAngle(item.imageRotation, IMAGE_ANGLE_LIMITS.rotation),
                skew: clampAngle(item.imageSkew, IMAGE_ANGLE_LIMITS.skew),
                cardTilt: item.cardTilt === undefined
                    ? DEFAULT_CARD_TILT
                    : clampAngle(item.cardTilt, IMAGE_ANGLE_LIMITS.cardTilt)
            };
        }

        function normalizeStoryCardColors(item) {
            const savedColors = item.storyCardColors && typeof item.storyCardColors === 'object'
                ? item.storyCardColors
                : {};
            const colors = {};
            Object.keys(STORY_CARD_DEFAULT_COLORS).forEach(key => {
                const value = savedColors[key];
                colors[key] = typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
                    ? value
                    : STORY_CARD_DEFAULT_COLORS[key];
            });
            return colors;
        }

        function normalizeStoryCardFonts(item) {
            const savedFonts = item.storyCardFonts && typeof item.storyCardFonts === 'object'
                ? item.storyCardFonts
                : {};
            return {
                heading: Object.prototype.hasOwnProperty.call(STORY_CARD_FONTS.heading, savedFonts.heading)
                    ? savedFonts.heading
                    : 'editorial',
                body: Object.prototype.hasOwnProperty.call(STORY_CARD_FONTS.body, savedFonts.body)
                    ? savedFonts.body
                    : 'modern'
            };
        }

        function renderStoryCardFormAppearance(prefix, item = {}) {
            const colors = normalizeStoryCardColors(item);
            const fonts = normalizeStoryCardFonts(item);
            storyCardFormSettings[prefix] = { colors, fonts };
            const container = document.getElementById(`${prefix}StoryCardAppearance`);
            if (!container) return;
            container.innerHTML = `
                <section class="story-card-form-appearance" aria-label="Card color and font settings">
                    <h4 class="mb-3 text-xs uppercase tracking-[0.18em] text-sand">Card colors and fonts</h4>
                    <div class="story-card-form-colors">
                        ${Object.entries(STORY_CARD_COLOR_LABELS).map(([key, label]) => `
                            <label class="story-card-form-color">
                                <span>${label}</span>
                                <input type="color" aria-label="${label}" value="${colors[key]}" oninput="updateStoryCardFormColor('${prefix}', '${key}', this.value)">
                            </label>
                        `).join('')}
                    </div>
                    <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${Object.entries(STORY_CARD_FONT_LABELS).map(([type, options]) => `
                            <label class="flex flex-col gap-1 text-[10px] uppercase tracking-wider">
                                ${type === 'heading' ? 'Heading font' : 'Body font'}
                                <select class="story-card-form-font" aria-label="${type === 'heading' ? 'Heading font' : 'Body font'}" onchange="updateStoryCardFormFont('${prefix}', '${type}', this.value)">
                                    ${Object.entries(options).map(([key, label]) => `<option value="${key}"${fonts[type] === key ? ' selected' : ''}>${label}</option>`).join('')}
                                </select>
                            </label>
                        `).join('')}
                    </div>
                </section>`;
            updateStoryCardFormPreview(prefix);
        }

        function updateStoryCardFormPreview(prefix) {
            const settings = storyCardFormSettings[prefix];
            const preview = document.getElementById(`${prefix}ImagePreview`);
            if (!settings || !preview) return;
            preview.style.setProperty('--story-card-background', settings.colors.background);
            preview.style.setProperty('--story-card-surface', settings.colors.surface);
            preview.style.setProperty('--story-card-border', settings.colors.border);
            preview.style.setProperty('--story-card-accent', settings.colors.accent);
            preview.style.setProperty('--story-card-title', settings.colors.title);
            preview.style.setProperty('--story-card-body', settings.colors.body);
            preview.style.setProperty('--story-card-heading-font', STORY_CARD_FONTS.heading[settings.fonts.heading]);
            preview.style.setProperty('--story-card-body-font', STORY_CARD_FONTS.body[settings.fonts.body]);
            preview.querySelectorAll('.image-preview-placeholder').forEach(placeholder => {
                placeholder.style.color = settings.colors.body;
                placeholder.style.background = `linear-gradient(145deg, ${settings.colors.accent}66, ${settings.colors.surface} 60%, ${settings.colors.background})`;
                placeholder.style.fontFamily = STORY_CARD_FONTS.body[settings.fonts.body];
            });
            updateStoryCardLivePreview(prefix);
        }

        function updateStoryCardFormColor(prefix, key, value) {
            if (!Object.prototype.hasOwnProperty.call(STORY_CARD_DEFAULT_COLORS, key) || !/^#[0-9a-f]{6}$/i.test(value)) return;
            storyCardFormSettings[prefix].colors[key] = value;
            updateStoryCardFormPreview(prefix);
        }

        function updateStoryCardFormFont(prefix, type, value) {
            if (!STORY_CARD_FONTS[type] || !Object.prototype.hasOwnProperty.call(STORY_CARD_FONTS[type], value)) return;
            storyCardFormSettings[prefix].fonts[type] = value;
            updateStoryCardFormPreview(prefix);
        }

        function applyStoryCardCustomization(card, item) {
            const colors = normalizeStoryCardColors(item);
            const fonts = normalizeStoryCardFonts(item);
            const settings = normalizeImageSettings(item);
            Object.keys(STORY_CARD_COLOR_VARIABLES).forEach(key => {
                card.style.setProperty(STORY_CARD_COLOR_VARIABLES[key], colors[key]);
            });
            card.style.setProperty('--story-card-heading-font', STORY_CARD_FONTS.heading[fonts.heading]);
            card.style.setProperty('--story-card-body-font', STORY_CARD_FONTS.body[fonts.body]);
            card.style.setProperty('--card-tilt', `${settings.cardTilt}deg`);
        }

        function renderStoryCardCustomizer(item, settings, index) {
            const colors = normalizeStoryCardColors(item);
            const fonts = normalizeStoryCardFonts(item);
            const angleControls = [
                { key: 'imageRotation', label: 'Media rotate', value: settings.rotation, limit: IMAGE_ANGLE_LIMITS.rotation },
                { key: 'imageSkew', label: 'Media skew', value: settings.skew, limit: IMAGE_ANGLE_LIMITS.skew },
                { key: 'cardTilt', label: 'Card tilt', value: settings.cardTilt, limit: IMAGE_ANGLE_LIMITS.cardTilt }
            ];
            const colorLabels = {
                background: 'Card background',
                surface: 'Card surface',
                border: 'Border',
                accent: 'Accent / badge',
                title: 'Title',
                body: 'Body text'
            };
            const fontOptions = {
                heading: { editorial: 'Editorial serif', modern: 'Modern sans-serif', classic: 'Classic serif', notoLao: 'Noto Sans Lao' },
                body: { modern: 'Clean sans-serif', editorial: 'Editorial serif', system: 'System sans-serif', notoLao: 'Noto Sans Lao' }
            };

            return `
                <details class="story-card-customizer mt-5" data-admin-only="true" data-story-customizer-index="${index}" onclick="event.stopPropagation()">
                    <summary class="memory-action-control memory-action-control--expand">
                        <span>Customize this card</span><span class="memory-action-control__indicator" aria-hidden="true">+</span>
                    </summary>
                    <div class="story-card-customizer__panel mt-3 space-y-4 rounded-2xl p-4" onclick="event.stopPropagation()">
                        <div>
                            <span class="mb-2 block text-[10px] uppercase tracking-[0.18em]">Design</span>
                            <div class="image-preset-grid" role="group" aria-label="Story card design">
                                ${Object.entries(IMAGE_PRESETS).map(([style, preset]) => `
                                    <button type="button" class="image-preset-option${settings.galleryStyle === style ? ' is-active' : ''}" aria-pressed="${settings.galleryStyle === style}" onclick="event.stopPropagation(); updateStoryCardSetting(${index}, 'galleryStyle', '${style}')">
                                        <span class="block text-xs font-medium">${escapeHtml(preset.label)}</span>
                                        <span class="mt-1 block text-[9px]">${escapeHtml(preset.description)}</span>
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                        <div>
                            <span class="mb-2 block text-[10px] uppercase tracking-[0.18em]">Media orientation</span>
                            <div class="flex gap-2" role="group" aria-label="Story card media orientation">
                                <button type="button" class="image-orientation-option${settings.orientation === 'landscape' ? ' is-active' : ''}" aria-pressed="${settings.orientation === 'landscape'}" onclick="event.stopPropagation(); updateStoryCardSetting(${index}, 'orientation', 'landscape')">Landscape · 16:9</button>
                                <button type="button" class="image-orientation-option${settings.orientation === 'portrait' ? ' is-active' : ''}" aria-pressed="${settings.orientation === 'portrait'}" onclick="event.stopPropagation(); updateStoryCardSetting(${index}, 'orientation', 'portrait')">Portrait · 4:5</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            ${angleControls.map(control => `
                                <label class="block text-[10px] uppercase tracking-wider">
                                    <span class="mb-1 flex justify-between gap-2">
                                        <span>${control.label}</span>
                                        <output data-story-angle-output="${control.key}">${control.value}°</output>
                                    </span>
                                    <input type="range" min="${-control.limit}" max="${control.limit}" step="1" value="${control.value}" aria-label="${control.label}" oninput="updateStoryCardSetting(${index}, '${control.key}', this.value)" class="w-full accent-rosegold">
                                </label>
                            `).join('')}
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            ${Object.entries(colorLabels).map(([key, label]) => `
                                <label class="flex items-center justify-between gap-2 text-[10px]">
                                    <span>${label}</span>
                                    <input type="color" aria-label="${label}" value="${colors[key]}" oninput="updateStoryCardColor(${index}, '${key}', this.value)">
                                </label>
                            `).join('')}
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label class="flex flex-col gap-1 text-[10px] uppercase tracking-wider">
                                Heading font
                                <select class="px-2 py-2 text-xs normal-case tracking-normal" onchange="updateStoryCardFont(${index}, 'heading', this.value)">
                                    ${Object.entries(fontOptions.heading).map(([key, label]) => `<option value="${key}"${fonts.heading === key ? ' selected' : ''}>${label}</option>`).join('')}
                                </select>
                            </label>
                            <label class="flex flex-col gap-1 text-[10px] uppercase tracking-wider">
                                Body font
                                <select class="px-2 py-2 text-xs normal-case tracking-normal" onchange="updateStoryCardFont(${index}, 'body', this.value)">
                                    ${Object.entries(fontOptions.body).map(([key, label]) => `<option value="${key}"${fonts.body === key ? ' selected' : ''}>${label}</option>`).join('')}
                                </select>
                            </label>
                        </div>
                        <button type="button" class="memory-action-control memory-action-control--primary w-full" onclick="event.stopPropagation(); saveTimelineNow(${index})">Save card settings</button>
                    </div>
                </details>`;
        }

        function getStoryCardDraftKey(index) {
            return appState.milestones[index]?.id || `milestone-${index}`;
        }

        function getStoryCardPreviewItem(index) {
            const item = appState.milestones[index];
            const draft = storyCardDrafts.get(getStoryCardDraftKey(index));
            if (!item || !draft) return item;
            return {
                ...item,
                ...draft,
                storyCardColors: {
                    ...normalizeStoryCardColors(item),
                    ...(draft.storyCardColors || {})
                },
                storyCardFonts: {
                    ...normalizeStoryCardFonts(item),
                    ...(draft.storyCardFonts || {})
                }
            };
        }

        function updateStoryCardDraft(index, changes) {
            const item = appState.milestones[index];
            if (!item) return;
            const draftKey = getStoryCardDraftKey(index);
            const current = storyCardDrafts.get(draftKey) || {};
            storyCardDrafts.set(draftKey, {
                ...current,
                ...changes,
                ...(changes.storyCardColors ? {
                    storyCardColors: {
                        ...normalizeStoryCardColors(item),
                        ...(current.storyCardColors || {}),
                        ...changes.storyCardColors
                    }
                } : {}),
                ...(changes.storyCardFonts ? {
                    storyCardFonts: {
                        ...normalizeStoryCardFonts(item),
                        ...(current.storyCardFonts || {}),
                        ...changes.storyCardFonts
                    }
                } : {})
            });
        }

        function updateStoryCardSetting(index, key, value) {
            if (!requireStoryAdmin()) return;
            const item = getStoryCardPreviewItem(index);
            if (!item) return;
            const structuralChange = key === 'galleryStyle' || key === 'orientation';
            const changes = {};
            if (key === 'galleryStyle') {
                if (!Object.prototype.hasOwnProperty.call(IMAGE_PRESETS, value)) return;
                changes.galleryStyle = value;
            } else if (key === 'orientation') {
                if (value !== 'landscape' && value !== 'portrait') return;
                changes.imageOrientation = value;
            } else if (['imageRotation', 'imageSkew', 'cardTilt'].includes(key)) {
                const settings = normalizeImageSettings({ ...item, [key]: value });
                changes.imageRotation = settings.rotation;
                changes.imageSkew = settings.skew;
                changes.cardTilt = settings.cardTilt;
                const card = document.querySelector(`.memory-story-card[data-story-card-index="${index}"]`);
                const output = card?.querySelector(`[data-story-angle-output="${key}"]`);
                if (output) output.value = `${settings[key === 'imageRotation' ? 'rotation' : key === 'imageSkew' ? 'skew' : 'cardTilt']}°`;
            } else {
                return;
            }

            updateStoryCardDraft(index, changes);
            if (structuralChange) {
                const customizerWasOpen = document.querySelector(`.story-card-customizer[data-story-customizer-index="${index}"]`)?.open || false;
                renderTimeline();
                const customizer = document.querySelector(`.story-card-customizer[data-story-customizer-index="${index}"]`);
                if (customizer && customizerWasOpen) customizer.open = true;
                return;
            }

            const card = document.querySelector(`.memory-story-card[data-story-card-index="${index}"]`);
            if (!card) return;
            const previewItem = getStoryCardPreviewItem(index);
            applyStoryCardCustomization(card, previewItem);
            const settings = normalizeImageSettings(previewItem);
            card.querySelectorAll('.memory-gallery__photo[data-photo-index]').forEach(photo => {
                photo.style.cssText = photoTransformStyle(settings, Number(photo.dataset.photoIndex));
            });
        }

        function updateStoryCardColor(index, key, value) {
            if (!requireStoryAdmin()) return;
            if (!Object.prototype.hasOwnProperty.call(STORY_CARD_COLOR_VARIABLES, key) || !/^#[0-9a-f]{6}$/i.test(value)) return;
            const item = getStoryCardPreviewItem(index);
            if (!item) return;
            updateStoryCardDraft(index, { storyCardColors: { [key]: value } });
            const card = document.querySelector(`.memory-story-card[data-story-card-index="${index}"]`);
            if (card) applyStoryCardCustomization(card, getStoryCardPreviewItem(index));
        }

        function updateStoryCardFont(index, type, value) {
            if (!requireStoryAdmin()) return;
            if (!Object.prototype.hasOwnProperty.call(STORY_CARD_FONTS, type) || !Object.prototype.hasOwnProperty.call(STORY_CARD_FONTS[type], value)) return;
            const item = getStoryCardPreviewItem(index);
            if (!item) return;
            updateStoryCardDraft(index, { storyCardFonts: { [type]: value } });
            const card = document.querySelector(`.memory-story-card[data-story-card-index="${index}"]`);
            if (card) applyStoryCardCustomization(card, getStoryCardPreviewItem(index));
        }

        async function saveTimelineNow(index) {
            if (!requireStoryAdmin()) return;
            if (!appState.milestones[index]) return;
            if (applyingSharedState) {
                showToast('Wait for shared changes to finish loading');
                return;
            }
            const draftKey = getStoryCardDraftKey(index);
            const draft = storyCardDrafts.get(draftKey);
            if (!draft) {
                showToast('Change a card setting before saving');
                return;
            }
            appState.milestones[index] = {
                ...appState.milestones[index],
                ...draft,
                storyCardColors: {
                    ...normalizeStoryCardColors(appState.milestones[index]),
                    ...(draft.storyCardColors || {})
                },
                storyCardFonts: {
                    ...normalizeStoryCardFonts(appState.milestones[index]),
                    ...(draft.storyCardFonts || {})
                }
            };
            storyCardDrafts.delete(draftKey);
            const savedLocally = saveLocalState();
            if (!firebaseConfigured) {
                renderTimeline();
                if (savedLocally) showToast('Card settings saved on this device');
                return;
            }

            if (sharedSaveTimer) {
                clearTimeout(sharedSaveTimer);
                sharedSaveTimer = null;
            }
            setPendingSharedSync(savedLocally);
            sharedSaveRevision += 1;
            const revision = sharedSaveRevision;
            try {
                await publishSharedState(revision);
                if (revision === sharedSaveRevision) showToast('Card settings saved');
            } catch (error) {
                console.error('Could not save card settings to Firebase:', error);
                showToast(savedLocally
                    ? 'Could not sync settings; saved on this device'
                    : 'Could not save settings; please try again');
            }
        }

        function googleMapsSearchUrl(location) {
            return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(location || '').trim())}`;
        }

        function normalizeGoogleMapsPin(value) {
            const text = String(value || '').trim();
            if (!text) return '';

            const coordinates = text.match(/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
            if (coordinates) {
                const latitude = Number(coordinates[1]);
                const longitude = Number(coordinates[2]);
                if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
                return googleMapsSearchUrl(`${latitude},${longitude}`);
            }

            const url = text.match(/^https:\/\/([^/?#]+)(\/[^?#]*)?/i);
            if (!url) return null;
            const host = url[1].toLowerCase();
            const path = url[2] || '/';
            const googleMapsPath = ['google.com', 'www.google.com'].includes(host)
                && (path === '/maps' || path.startsWith('/maps/'));
            const mapsSubdomain = host === 'maps.google.com'
                && (path === '/' || path === '/maps' || path.startsWith('/maps/'));
            const shortMapsLink = host === 'maps.app.goo.gl' && path.length > 1;
            const legacyShortMapsLink = host === 'goo.gl' && path.startsWith('/maps/');

            return googleMapsPath || mapsSubdomain || shortMapsLink || legacyShortMapsLink ? text : null;
        }

        function googleMapsLocationUrl(item) {
            return normalizeGoogleMapsPin(item.mapUrl) || googleMapsSearchUrl(item.location);
        }

        function openGoogleMapsPinPicker(prefix) {
            const isNew = prefix === 'new';
            const location = document.getElementById(isNew ? 'newLocation' : 'editMilestoneLocation').value;
            const mapPin = normalizeGoogleMapsPin(document.getElementById(isNew ? 'newMapPin' : 'editMilestoneMapPin').value);
            if (mapPin === null) {
                showToast('Enter a Google Maps link or valid latitude, longitude coordinates');
                return;
            }
            if (!mapPin && !location.trim()) {
                showToast('Enter a location or coordinates first');
                return;
            }
            window.open(mapPin || googleMapsSearchUrl(location), '_blank', 'noopener,noreferrer');
        }

        function galleryClassNames(settings, imageCount) {
            const columns = imageCount === 1 ? 'one' : imageCount === 2 ? 'two' : 'three';
            const feature = ['clean', 'framed'].includes(settings.galleryStyle) && imageCount === 3 ? ' memory-gallery--feature' : '';
            const orientation = settings.orientation === 'portrait' ? ' memory-gallery--portrait' : '';
            const triptych = settings.galleryStyle === 'clean' && imageCount === 3 && settings.orientation === 'landscape' ? ' memory-gallery--triptych' : '';
            return `memory-gallery memory-gallery--${columns} memory-gallery--${settings.galleryStyle}${feature}${orientation}${triptych}`;
        }

        function photoTransformStyle(settings, photoIndex) {
            const preset = IMAGE_PRESETS[settings.galleryStyle];
            const rotationOffset = preset.rotationOffsets[photoIndex] || 0;
            const skewOffset = preset.skewOffsets[photoIndex] || 0;
            return `--photo-rotate:${settings.rotation + rotationOffset}deg;--photo-skew:${settings.skew + skewOffset}deg;`;
        }

        function renderImagePresetControls() {
            ['new', 'edit'].forEach(prefix => {
                const container = document.getElementById(`${prefix}ImagePresetOptions`);
                container.innerHTML = Object.entries(IMAGE_PRESETS).map(([style, preset], index) => `
                    <button type="button" class="image-preset-option${index === 0 ? ' is-active' : ''}" data-style="${style}" aria-pressed="${index === 0}" onclick="selectImageStyle('${prefix}', '${style}')">
                        <span class="block text-sm font-medium">${escapeHtml(preset.label)}</span>
                        <span class="mt-1 block text-[10px] text-sand/70">${escapeHtml(preset.description)}</span>
                    </button>
                `).join('');
            });
        }

        function renderImageGallery(images, settings, { preview = false, title = '', milestoneIndex = -1, prefix = 'new' } = {}) {
            const displayImages = preview && !images.length ? [null, null, null] : images.slice(0, 3);
            const isFeature = ['clean', 'framed'].includes(settings.galleryStyle) && displayImages.length === 3;
            const isTriptych = settings.galleryStyle === 'clean' && displayImages.length === 3 && settings.orientation === 'landscape';
            const displayOrder = isTriptych ? [0, 1, 2] : isFeature ? [1, 0, 2] : displayImages.map((_, index) => index);

            return `<div class="${galleryClassNames(settings, displayImages.length)}">
                ${displayOrder.map((photoIndex, layoutIndex) => {
                    const media = displayImages[photoIndex];
                    const isFeatureMain = isFeature && !isTriptych && layoutIndex === 0;
                    const cellClass = isFeatureMain ? ' memory-gallery__photo--tall' : '';
                    const style = photoTransformStyle(settings, photoIndex);
                    const isVideo = Boolean(media && typeof media === 'object' && media.type === 'video');
                    const source = typeof media === 'string' ? media : media && media.src;
                    const content = source
                        ? isVideo
                            ? `<video src="${escapeHtml(source)}" ${preview ? 'controls' : 'autoplay loop'} muted playsinline preload="metadata"></video><span class="absolute bottom-2 left-2 rounded-full bg-obsidian/80 px-2 py-1 text-[10px] uppercase tracking-wider text-cream">▶ Video</span>`
                            : `<img src="${escapeHtml(source)}" alt="${escapeHtml(title)} — photo ${photoIndex + 1}">`
                        : `<span class="image-preview-placeholder">PHOTO 0${photoIndex + 1}</span>`;

                    if (preview) {
                        const removeButton = images.length
                            ? `<button type="button" class="image-preview-remove" aria-label="Remove ${isVideo ? 'video' : 'photo'} ${photoIndex + 1}" onclick="removePreviewImage('${prefix}', ${photoIndex})">&times;</button>`
                            : '';
                        return `<div class="memory-gallery__photo${cellClass}" style="${style}">${content}${removeButton}</div>`;
                    }

                    return `<button type="button" class="memory-gallery__photo${cellClass}" data-photo-index="${photoIndex}" style="${style}" onclick="openPhotoViewer(${milestoneIndex}, ${photoIndex})" aria-label="Open ${isVideo ? 'video' : 'photo'} ${photoIndex + 1} of ${displayImages.length} for ${escapeHtml(title)}">
                        ${content}<span class="memory-gallery__shade"></span>
                    </button>`;
                }).join('')}
            </div>`;
        }

        function renderPhotoGallery(item, milestoneIndex) {
            const images = getMilestoneImages(item).slice(0, 3);
            if (!images.length) {
                return `<div class="w-full h-full bg-gradient-to-br ${item.palette || 'from-[#3B2621] via-[#1F1715] to-[#110D0C]'} flex items-center justify-center p-6">
                    ${renderAtmosphericArt(item.motif)}
                </div>`;
            }

            return renderImageGallery(images, normalizeImageSettings(item), {
                title: item.title,
                milestoneIndex
            });
        }

        function clearEditorPreviewImages(prefix) {
            editorPreviewVersion[prefix]++;
            editorPreviewImages[prefix] = [];
            editorPreviewPending[prefix] = false;
            const inputId = prefix === 'new' ? 'newPhotoInput' : 'editMilestonePhoto';
            document.getElementById(inputId).disabled = false;
        }

        function selectImageStyle(prefix, style) {
            if (!Object.prototype.hasOwnProperty.call(IMAGE_PRESETS, style)) return;
            document.getElementById(`${prefix}GalleryStyle`).value = style;
            const formId = prefix === 'new' ? 'addMilestoneForm' : 'editMilestoneForm';
            document.querySelectorAll(`#${formId} [data-style]`).forEach(button => {
                const isActive = button.dataset.style === style;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            });
            updateImagePreview(prefix);
        }

        function selectImageOrientation(prefix, orientation) {
            if (orientation !== 'landscape' && orientation !== 'portrait') return;
            document.getElementById(`${prefix}ImageOrientation`).value = orientation;
            const formId = prefix === 'new' ? 'addMilestoneForm' : 'editMilestoneForm';
            document.querySelectorAll(`#${formId} [data-orientation]`).forEach(button => {
                const isActive = button.dataset.orientation === orientation;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            });
            updateImagePreview(prefix);
        }

        function selectTimelineSide(prefix, side) {
            if (side !== 'left' && side !== 'right') return;
            document.getElementById(`${prefix}TimelineSide`).value = side;
            updateImagePreview(prefix);
        }

        function updateImagePreview(prefix) {
            const settings = normalizeImageSettings({
                galleryStyle: document.getElementById(`${prefix}GalleryStyle`).value,
                imageOrientation: document.getElementById(`${prefix}ImageOrientation`).value,
                imageRotation: document.getElementById(`${prefix}ImageRotation`).value,
                imageSkew: document.getElementById(`${prefix}ImageSkew`).value,
                cardTilt: document.getElementById(`${prefix}CardTilt`).value
            });
            document.getElementById(`${prefix}ImageRotationValue`).textContent = `${settings.rotation}°`;
            document.getElementById(`${prefix}ImageSkewValue`).textContent = `${settings.skew}°`;
            document.getElementById(`${prefix}CardTiltValue`).textContent = `${settings.cardTilt}°`;

            const preview = document.getElementById(`${prefix}ImagePreview`);
            preview.style.setProperty('--card-tilt', `${settings.cardTilt}deg`);
            preview.classList.toggle('image-preview-frame--portrait', settings.orientation === 'portrait');
            const formId = prefix === 'new' ? 'addMilestoneForm' : 'editMilestoneForm';
            document.querySelectorAll(`#${formId} [data-style]`).forEach(button => {
                const isActive = button.dataset.style === settings.galleryStyle;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            });
            document.querySelectorAll(`#${formId} [data-orientation]`).forEach(button => {
                const isActive = button.dataset.orientation === settings.orientation;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            });
            const timelineSide = document.getElementById(`${prefix}TimelineSide`).value === 'right' ? 'right' : 'left';
            document.querySelectorAll(`#${formId} [data-timeline-side]`).forEach(button => {
                const isActive = button.dataset.timelineSide === timelineSide;
                button.classList.toggle('is-active', isActive);
                button.setAttribute('aria-pressed', String(isActive));
            });
            const images = editorPreviewImages[prefix];
            const previewTriptych = settings.galleryStyle === 'clean' && settings.orientation === 'landscape' && (images.length === 0 || images.length === 3);
            preview.classList.toggle('image-preview-frame--triptych', previewTriptych);
            preview.innerHTML = renderImageGallery(images, settings, {
                preview: true,
                prefix,
                title: prefix === 'edit'
                    ? (appState.milestones[Number(document.getElementById('editMilestoneIndex').value)] || {}).title || 'Memory'
                    : 'New memory'
            });
            updateStoryCardFormPreview(prefix);
            if (editorPreviewPending[prefix]) {
                const status = document.createElement('span');
                status.className = 'image-preview-message';
                status.textContent = 'Preparing selected media…';
                preview.appendChild(status);
            }
            updateStoryCardLivePreview(prefix);
        }

        function updateStoryCardLivePreview(prefix) {
            const card = document.getElementById(`${prefix}MemoryLivePreview`);
            const photoPreview = document.getElementById(`${prefix}ImagePreview`);
            if (!card || !photoPreview) return;

            const isNew = prefix === 'new';
            const field = id => document.getElementById(`${isNew ? 'new' : 'editMilestone'}${id}`);
            const settings = normalizeImageSettings({
                galleryStyle: document.getElementById(`${prefix}GalleryStyle`).value,
                imageOrientation: document.getElementById(`${prefix}ImageOrientation`).value,
                imageRotation: document.getElementById(`${prefix}ImageRotation`).value,
                imageSkew: document.getElementById(`${prefix}ImageSkew`).value,
                cardTilt: document.getElementById(`${prefix}CardTilt`).value
            });
            const appearance = storyCardFormSettings[prefix] || {
                colors: { ...STORY_CARD_DEFAULT_COLORS }, fonts: { heading: 'editorial', body: 'modern' }
            };
            const date = formatDateDisplay(prefix) || 'Choose a date';
            const title = field('Title').value.trim() || 'Your memory title';
            const location = field('Location').value.trim() || 'Our Favorite Place';
            const story = field('Story').value.trim() || 'Your memory story will appear here as you write.';
            const orientationClass = settings.orientation === 'portrait' ? 'memory-media-frame--portrait' : '';

            card.innerHTML = `
                <article class="memory-story-card memory-story-card--${settings.galleryStyle} story-card-live-preview__card">
                    <div class="memory-media-frame ${orientationClass} border-b">
                        <div class="story-card-live-preview__gallery">${photoPreview.innerHTML}</div>
                        <span class="story-card-badge absolute top-3 left-3 rounded-full px-3 py-1 text-[10px] font-mono tracking-widest">${escapeHtml(date)}</span>
                    </div>
                    <div class="story-card-live-preview__body">
                        <p class="story-card-location text-[10px] uppercase tracking-[0.2em]">${escapeHtml(location)}</p>
                        <h3 class="story-card-title mt-2 text-xl leading-snug">${escapeHtml(title)}</h3>
                        <p class="story-card-copy mt-2 text-sm leading-relaxed">${escapeHtml(story)}</p>
                    </div>
                </article>`;

            const liveCard = card.querySelector('.story-card-live-preview__card');
            applyStoryCardCustomization(liveCard, {
                ...settings,
                storyCardColors: appearance.colors,
                storyCardFonts: appearance.fonts
            });
            card.querySelectorAll('.image-preview-remove, .image-preview-message').forEach(control => control.remove());
        }

        async function handleMediaFileSelection(prefix) {
            const inputId = prefix === 'new' ? 'newPhotoInput' : 'editMilestonePhoto';
            const input = document.getElementById(inputId);
            const files = Array.from(input.files);
            if (!files.length) return;
            if (editorPreviewImages[prefix].length + files.length > 3) {
                input.value = '';
                showToast('A memory can contain up to three photos or videos. Remove an item before adding another.');
                updateImagePreview(prefix);
                return;
            }

            const version = ++editorPreviewVersion[prefix];
            editorPreviewPending[prefix] = true;
            input.disabled = true;
            updateImagePreview(prefix);
            try {
                const results = await Promise.allSettled(files.map(readMediaFile));
                if (version !== editorPreviewVersion[prefix]) return;
                const images = results.filter(result => result.status === 'fulfilled').map(result => result.value);
                const failedFiles = results.filter(result => result.status === 'rejected');
                if (!images.length) throw failedFiles[0]?.reason || new Error('Could not import the selected media.');
                editorPreviewImages[prefix] = editorPreviewImages[prefix].concat(images).slice(0, 3);
                editorPreviewPending[prefix] = false;
                input.disabled = false;
                input.value = '';
                updateImagePreview(prefix);
                if (failedFiles.length) {
                    showToast(`${failedFiles.length} file${failedFiles.length === 1 ? '' : 's'} could not be imported. Choose JPG, PNG, WebP, or MP4.`);
                }
            } catch (error) {
                if (version !== editorPreviewVersion[prefix]) return;
                editorPreviewPending[prefix] = false;
                input.disabled = false;
                input.value = '';
                console.error('Could not preview selected media:', error);
                showToast(error.message || 'Could not preview selected media');
                updateImagePreview(prefix);
            }
        }

        function removePreviewImage(prefix, index) {
            if (editorPreviewPending[prefix]) return;
            editorPreviewImages[prefix].splice(index, 1);
            updateImagePreview(prefix);
        }

        // =================================================================
        // 3. RENDER TIMELINE MILESTONES & SCROLLYTELLING OBSERVERS
        // =================================================================
        function renderTimeline() {
            // Apply personalized texts
            document.getElementById('coupleTitleBadge').textContent = appState.coupleNames;
            document.getElementById('heroSubtitle').textContent = appState.heroSubtitle;
            document.getElementById('loveLetterBody').textContent = appState.loveLetter;
            document.getElementById('letterSignature').textContent = appState.signature;
            document.getElementById('heartCounterBadge').textContent = appState.heartsSent || 0;

            const container = document.getElementById('milestonesContainer');
            container.innerHTML = '';

            appState.milestones.forEach((savedItem, index) => {
                const item = getStoryCardPreviewItem(index) || savedItem;
                const article = document.createElement('article');
                article.className = 'milestone-card relative flex flex-col md:flex-row items-start md:items-center';
                article.setAttribute('data-year', item.year);
                const timelineSide = item.timelineSide === 'right' ? 'right' : 'left';
                article.setAttribute('data-side', timelineSide);
                const cardColumnClasses = timelineSide === 'right'
                    ? 'w-full md:w-1/2 pl-14 md:pl-14 lg:pl-20 md:pr-0 md:order-2'
                    : 'w-full md:w-1/2 pl-14 md:pl-0 md:pr-14 lg:pr-20 md:order-1';
                const watermarkColumnClasses = timelineSide === 'right'
                    ? 'hidden md:flex md:w-1/2 md:pr-16 md:order-1 justify-end items-center pointer-events-none select-none'
                    : 'hidden md:flex md:w-1/2 md:pl-16 md:order-2 justify-start items-center pointer-events-none select-none';

                const location = String(item.location || '').trim();
                const locationLabel = location || (normalizeGoogleMapsPin(item.mapUrl) ? 'Pinned location' : '');
                const locationMarkup = locationLabel
                    ? `<a href="${googleMapsLocationUrl(item)}" target="_blank" rel="noopener noreferrer" title="Open in Google Maps" aria-label="Open ${escapeHtml(locationLabel)} in Google Maps" class="transition-colors">${escapeHtml(locationLabel)} <span aria-hidden="true" class="text-[10px]">↗</span></a>`
                    : '<span>Together</span>';
                const imageSettings = normalizeImageSettings(item);
                const hasTriptych = imageSettings.galleryStyle === 'clean'
                    && imageSettings.orientation === 'landscape'
                    && getMilestoneImages(item).length === 3;
                const mediaFrameStyle = imageSettings.orientation === 'portrait'
                    ? 'memory-media-frame--portrait'
                    : hasTriptych ? 'memory-media-frame--triptych' : '';
                const mediaContent = renderPhotoGallery(item, index);
                const cardCustomization = renderStoryCardCustomizer(item, imageSettings, index);
                const storyDetailAttrs = index === 0
                    ? `data-story-detail-index="${index}" tabindex="0" role="group" aria-label="Open story details for ${escapeHtml(item.title)}"`
                    : '';

                article.innerHTML = `
                    <!-- Glowing Timeline Node Dot -->
                    <div class="absolute left-5 md:left-1/2 top-8 md:top-1/2 -translate-x-1/2 md:-translate-y-1/2 z-20 flex items-center justify-center">
                        <span class="w-3.5 h-3.5 rounded-full bg-obsidian border-2 border-rosegold timeline-glow"></span>
                    </div>

                    <!-- Card Content Column -->
                    <div class="${cardColumnClasses}">
                        <div class="group memory-story-card memory-story-card--${imageSettings.galleryStyle} editorial-glass rounded-3xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.55)] hover:border-rosegold/40" data-story-card-index="${index}" ${storyDetailAttrs} onclick="openStoryCardDetail(event, ${index})" onkeydown="if(event.target === this && (event.key === 'Enter' || event.key === ' ')){event.preventDefault();openPhotoViewer(${index}, 0)}" style="--card-tilt:${imageSettings.cardTilt}deg;">
                            
                            <!-- Photographic / Atmospheric Frame -->
                            <div class="memory-media-frame ${mediaFrameStyle} border-b border-cream/10">
                                ${mediaContent}
                                <div class="story-card-badge absolute top-4 left-4 px-3.5 py-1 rounded-full bg-obsidian/75 backdrop-blur-md border text-[11px] font-mono tracking-widest">
                                    ${escapeHtml(item.dateDisplay)}
                                </div>
                            </div>

                            <!-- Editorial Text Body -->
                            <div class="p-6 sm:p-8">
                                <div class="story-card-location flex items-center gap-2 text-xs uppercase tracking-[0.22em] mb-2">
                                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                                    </svg>
                                    <span>${locationMarkup}</span>
                                </div>

                                <h3 class="story-card-title text-2xl sm:text-3xl font-normal leading-snug mb-3 transition-colors">
                                    ${escapeHtml(item.title)}
                                </h3>

                                <p class="story-card-copy text-sm sm:text-base font-light leading-relaxed">
                                    ${escapeHtml(item.story)}
                                </p>
                                ${cardCustomization}
                                <button type="button" onclick="openPhotoViewer(${index}, 0)" class="story-card-view-button mt-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] transition-colors">
                                    View memory
                                    <span aria-hidden="true">&rarr;</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Opposite Side Chapter Watermark (Desktop Only for Editorial Balance) -->
                    <div class="${watermarkColumnClasses}">
                        <div class="text-left">
                            <span class="font-serif italic text-6xl lg:text-7xl text-cream/[0.07] block leading-none">
                                0${index + 1}
                            </span>
                            <span class="text-xs uppercase tracking-[0.3em] text-rosegold/50 mt-2 block">
                                ${escapeHtml(item.year)}
                            </span>
                        </div>
                    </div>
                `;

                container.appendChild(article);
                const storyCard = article.querySelector('.memory-story-card');
                applyStoryCardCustomization(storyCard, item);
            });

            setupScrollObservers();
        }

        // =================================================================
        // 4. SCROLL-DRIVEN THREAD & INTERSECTION OBSERVER
        // =================================================================
        function setupScrollObservers() {
            const cards = document.querySelectorAll('.milestone-card');
            const activeYearEl = document.getElementById('activeChapterYear');

            if (timelineObserver) timelineObserver.disconnect();
            timelineObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        const year = entry.target.getAttribute('data-year');
                        if (year && activeYearEl) {
                            activeYearEl.textContent = year;
                        }
                    }
                });
            }, {
                threshold: 0.2,
                rootMargin: '0px 0px -80px 0px'
            });

            cards.forEach(card => timelineObserver.observe(card));
        }

        function handleScrollProgress() {
            const scrollY = window.scrollY;
            const heroHeight = document.getElementById('heroSection').offsetHeight;
            const stickyHeader = document.getElementById('stickyHeader');

            // Reveal floating sticky header once user scrolls past 45% of hero
            if (scrollY > heroHeight * 0.45) {
                stickyHeader.classList.remove('opacity-0', '-translate-y-4', 'pointer-events-none');
            } else {
                stickyHeader.classList.add('opacity-0', '-translate-y-4', 'pointer-events-none');
            }

            // Draw glowing vertical timeline thread proportional to scroll position
            const wrapper = document.getElementById('timelineWrapper');
            const progressLine = document.getElementById('timelineProgressLine');
            if (wrapper && progressLine) {
                const rect = wrapper.getBoundingClientRect();
                const windowCenter = window.innerHeight * 0.55;
                const scrolledInside = windowCenter - rect.top;
                const percentage = Math.max(0, Math.min(100, (scrolledInside / rect.height) * 100));
                progressLine.style.height = `${percentage}%`;
            }
        }

        // =================================================================
        // 5. HEART PARTICLE BURST INTERACTION
        // =================================================================
        function triggerHeartBurst(event) {
            appState.heartsSent = (appState.heartsSent || 0) + 1;
            document.getElementById('heartCounterBadge').textContent = appState.heartsSent;
            saveState();

            const rect = event.currentTarget.getBoundingClientRect();
            const originX = rect.left + rect.width / 2;
            const originY = rect.top + rect.height / 2;

            const themeStyles = getComputedStyle(document.documentElement);
            const colors = [
                themeStyles.getPropertyValue('--theme-accent').trim(),
                themeStyles.getPropertyValue('--theme-secondary').trim(),
                themeStyles.getPropertyValue('--story-card-title').trim() || '#F4EFEA',
                themeStyles.getPropertyValue('--theme-accent').trim()
            ].filter(Boolean);

            for (let i = 0; i < 16; i++) {
                const heart = document.createElement('div');
                heart.className = 'heart-particle';
                const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.4;
                const distance = 70 + Math.random() * 130;
                const tx = Math.cos(angle) * distance;
                const ty = Math.sin(angle) * distance - 60;
                const rot = (Math.random() - 0.5) * 60;
                const color = colors[i % colors.length];

                heart.style.left = `${originX}px`;
                heart.style.top = `${originY}px`;
                heart.style.setProperty('--tx', `${tx}px`);
                heart.style.setProperty('--ty', `${ty}px`);
                heart.style.setProperty('--rot', `${rot}deg`);

                heart.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="${color}"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
                document.body.appendChild(heart);

                setTimeout(() => heart.remove(), 1650);
            }
        }

        function updatePhotoViewer() {
            if (!photoViewerState) return;
            const { images, title, currentIndex, dateDisplay, location, story, motif } = photoViewerState;
            const image = document.getElementById('photoViewerImage');
            const video = document.getElementById('photoViewerVideo');
            const artwork = document.getElementById('photoViewerArtwork');
            const media = images[currentIndex];
            const isVideo = Boolean(media && typeof media === 'object' && media.type === 'video');
            const source = typeof media === 'string' ? media : media && media.src;
            const hasMedia = Boolean(source);
            image.classList.toggle('hidden', !hasMedia || isVideo);
            video.classList.toggle('hidden', !hasMedia || !isVideo);
            artwork.classList.toggle('hidden', hasMedia);
            artwork.classList.toggle('flex', !hasMedia);
            if (hasMedia && isVideo) {
                image.removeAttribute('src');
                video.src = source;
                video.load();
                artwork.innerHTML = '';
            } else if (hasMedia) {
                video.pause();
                video.removeAttribute('src');
                image.src = source;
                image.alt = `${title} — photo ${currentIndex + 1}`;
                artwork.innerHTML = '';
            } else {
                video.pause();
                video.removeAttribute('src');
                image.removeAttribute('src');
                artwork.innerHTML = renderAtmosphericArt(motif);
            }
            document.getElementById('photoViewerCaption').textContent = title;
            document.getElementById('photoViewerMeta').textContent = [dateDisplay, location].filter(Boolean).join(' · ');
            document.getElementById('photoViewerStory').textContent = story || '';
            document.getElementById('photoViewerCount').textContent = hasMedia ? `${currentIndex + 1} / ${images.length}` : 'Story';
            document.getElementById('photoViewerPrevious').classList.toggle('hidden', images.length < 2);
            document.getElementById('photoViewerNext').classList.toggle('hidden', images.length < 2);
        }

        function openStoryCardDetail(event, milestoneIndex) {
            if (event.target.closest('a, button, input, select, summary, details, .story-card-customizer')) return;
            openPhotoViewer(milestoneIndex, 0);
        }

        function openPhotoViewer(milestoneIndex, photoIndex) {
            const milestone = appState.milestones[milestoneIndex];
            if (!milestone) return;
            const images = getMilestoneImages(milestone).slice(0, 3);
            if (photoViewerCloseTimer) clearTimeout(photoViewerCloseTimer);
            photoViewerCloseTimer = null;
            photoViewerClosing = false;

            photoViewerState = {
                images,
                title: milestone.title || 'Our Memory',
                dateDisplay: milestone.dateDisplay || '',
                location: milestone.location || '',
                story: milestone.story || '',
                motif: milestone.motif || 'constellation',
                currentIndex: images.length ? Math.min(Math.max(photoIndex, 0), images.length - 1) : 0,
                returnFocus: document.activeElement
            };
            const viewer = document.getElementById('photoViewer');
            viewer.classList.remove('windows-slide-exit');
            viewer.querySelector('.windows-slide-panel').classList.remove('windows-slide-exit');
            viewer.classList.remove('hidden');
            viewer.classList.add('flex');
            document.body.classList.add('overflow-hidden');
            updatePhotoViewer();
            document.getElementById('photoViewerClose').focus();
        }

        function closePhotoViewer() {
            if (!photoViewerState || photoViewerClosing) return;
            photoViewerClosing = true;
            const returnFocus = photoViewerState.returnFocus;
            const viewer = document.getElementById('photoViewer');
            viewer.classList.add('windows-slide-exit');
            viewer.querySelector('.windows-slide-panel').classList.add('windows-slide-exit');
            const closeDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 280;
            photoViewerCloseTimer = setTimeout(() => {
                viewer.classList.add('hidden');
                viewer.classList.remove('flex', 'windows-slide-exit');
                viewer.querySelector('.windows-slide-panel').classList.remove('windows-slide-exit');
                if (document.getElementById('editorModal').classList.contains('hidden')) {
                    document.body.classList.remove('overflow-hidden');
                }
                document.getElementById('photoViewerImage').removeAttribute('src');
                const video = document.getElementById('photoViewerVideo');
                video.pause();
                video.removeAttribute('src');
                document.getElementById('photoViewerArtwork').innerHTML = '';
                photoViewerState = null;
                photoViewerClosing = false;
                photoViewerCloseTimer = null;
                if (returnFocus && returnFocus.isConnected) returnFocus.focus();
            }, closeDelay);
        }

        function navigatePhotoViewer(direction) {
            if (!photoViewerState || photoViewerClosing || photoViewerState.images.length < 2) return;
            const count = photoViewerState.images.length;
            photoViewerState.currentIndex = (photoViewerState.currentIndex + direction + count) % count;
            updatePhotoViewer();
        }

        function handleTimelineKeydown(event) {
            if (!photoViewerState) {
                const editorModal = document.getElementById('editorModal');
                if (event.key === 'Escape' && editorModal && !editorModal.classList.contains('hidden')) closeEditorModal();
                return;
            }
            if (event.key === 'Escape') closePhotoViewer();
            if (event.key === 'ArrowLeft') navigatePhotoViewer(-1);
            if (event.key === 'ArrowRight') navigatePhotoViewer(1);
            if (event.key === 'Tab') {
                const controls = [
                    document.getElementById('photoViewerClose'),
                    document.getElementById('photoViewerPrevious'),
                    document.getElementById('photoViewerNext')
                ].filter(control => !control.classList.contains('hidden'));
                const currentIndex = controls.indexOf(document.activeElement);
                const nextIndex = event.shiftKey
                    ? (currentIndex <= 0 ? controls.length - 1 : currentIndex - 1)
                    : (currentIndex === controls.length - 1 ? 0 : currentIndex + 1);
                event.preventDefault();
                controls[nextIndex].focus();
            }
        }

        // =================================================================
        // 6. CUSTOMIZATION MODAL (Add Memories, Upload Photos, Edit Text)
        // =================================================================
        function openEditorModal() {
            if (!requireStoryAdmin()) return;
            if (editorModalCloseTimer) clearTimeout(editorModalCloseTimer);
            editorModalCloseTimer = null;
            document.getElementById('editCoupleNames').value = appState.coupleNames;
            document.getElementById('editSignature').value = appState.signature;
            document.getElementById('editHeroSubtitle').value = appState.heroSubtitle;
            document.getElementById('editLoveLetter').value = appState.loveLetter;
            renderStoryCardFormAppearance('new');
            updateImagePreview('new');
            renderManageList();

            const modal = document.getElementById('editorModal');
            modal.classList.remove('windows-slide-exit');
            modal.querySelector('.windows-slide-panel').classList.remove('windows-slide-exit');
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            document.body.classList.add('overflow-hidden');
        }

        function closeEditorModal() {
            const modal = document.getElementById('editorModal');
            if (modal.classList.contains('hidden') || editorModalCloseTimer) return;
            modal.classList.add('windows-slide-exit');
            modal.querySelector('.windows-slide-panel').classList.add('windows-slide-exit');
            const closeDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 280;
            editorModalCloseTimer = setTimeout(() => {
                modal.classList.add('hidden');
                modal.classList.remove('flex', 'windows-slide-exit');
                modal.querySelector('.windows-slide-panel').classList.remove('windows-slide-exit');
                editorModalCloseTimer = null;
                if (!photoViewerState) document.body.classList.remove('overflow-hidden');
            }, closeDelay);
        }

        function switchEditorTab(tab) {
            const addForm = document.getElementById('addMilestoneForm');
            const detailsForm = document.getElementById('editDetailsForm');
            const manageTab = document.getElementById('manageMemoriesTab');

            const btnAdd = document.getElementById('tabAddBtn');
            const btnDetails = document.getElementById('tabDetailsBtn');
            const btnManage = document.getElementById('tabManageBtn');

            [addForm, detailsForm, manageTab].forEach(el => el.classList.add('hidden'));
            const activeTab = { add: btnAdd, details: btnDetails, manage: btnManage }[tab] || btnManage;
            [btnAdd, btnDetails, btnManage].forEach(btn => {
                const isActive = btn === activeTab;
                btn.classList.toggle('is-active', isActive);
                btn.setAttribute('aria-pressed', String(isActive));
            });

            if (tab === 'add') {
                addForm.classList.remove('hidden');
            } else if (tab === 'details') {
                detailsForm.classList.remove('hidden');
            } else {
                manageTab.classList.remove('hidden');
                renderManageList();
            }
        }

        async function readImageFile(file) {
            let bitmap = null;
            let imageUrl = '';
            let source;
            try {
                if (typeof createImageBitmap === 'function') {
                    try {
                        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
                    } catch {
                        // Fall back to the browser's image element decoder on devices without bitmap support.
                    }
                }
                if (bitmap) {
                    source = bitmap;
                } else {
                    imageUrl = URL.createObjectURL(file);
                    source = await new Promise((resolve, reject) => {
                        const image = new Image();
                        image.onload = () => resolve(image);
                        image.onerror = () => reject(new Error(`Could not open ${file.name}. On this phone, choose a JPG, PNG, or WebP photo.`));
                        image.src = imageUrl;
                    });
                }

                const scale = Math.min(1, 1600 / Math.max(source.width || source.naturalWidth, source.height || source.naturalHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round((source.width || source.naturalWidth) * scale));
                canvas.height = Math.max(1, Math.round((source.height || source.naturalHeight) * scale));
                const context = canvas.getContext('2d');
                if (!context) throw new Error('Could not prepare photo for saving.');
                context.fillStyle = '#0D0B0A';
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.drawImage(source, 0, 0, canvas.width, canvas.height);
                const compressed = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
                if (!compressed) throw new Error('Could not compress this photo on your device.');
                return await readBlobAsDataUrl(compressed);
            } finally {
                if (bitmap) bitmap.close();
                if (imageUrl) URL.revokeObjectURL(imageUrl);
            }
        }

        async function readMediaFile(file) {
            if (file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|bmp|avif|heic|heif)$/i.test(file.name)) {
                return readImageFile(file);
            }
            if (file.type === 'video/mp4' || /\.mp4$/i.test(file.name)) {
                if (file.size >= 25 * 1024 * 1024) {
                    throw new Error('MP4 videos must be smaller than 25 MB for sharing.');
                }
                const videoId = await storeVideoFile(file);
                return {
                    type: 'video',
                    videoId,
                    name: file.name,
                    src: URL.createObjectURL(file)
                };
            }
            throw new Error('Choose an image or an MP4 video.');
        }

        function parseDateDisplay(value) {
            const text = String(value || '').trim();
            const match = text.match(/^(\d{4})(?:\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{1,2}))?(?:\s*[—–-]\s*(.*))?$/);
            if (!match) return { date: '', time: '', label: text, year: '' };

            const [, year, month, day, suffix = ''] = match;
            const date = month && day
                ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                : '';
            const timeMatch = suffix.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
            if (!timeMatch) return { date, time: '', label: suffix.trim(), year };

            let hours = Number(timeMatch[1]);
            const meridiem = (timeMatch[3] || '').toUpperCase();
            if (meridiem) hours = (hours % 12) + (meridiem === 'PM' ? 12 : 0);
            return {
                date,
                time: `${String(hours).padStart(2, '0')}:${timeMatch[2]}`,
                label: '',
                year
            };
        }

        function syncChapterYear(prefix) {
            const dateId = prefix === 'new' ? 'newDateDate' : 'editMilestoneDateDate';
            const yearId = prefix === 'new' ? 'newYear' : 'editMilestoneYear';
            const date = document.getElementById(dateId).value;
            if (date) document.getElementById(yearId).value = date.slice(0, 4);
        }

        function formatDateDisplay(prefix) {
            const isNew = prefix === 'new';
            const date = document.getElementById(isNew ? 'newDateDate' : 'editMilestoneDateDate').value;
            const time = document.getElementById(isNew ? 'newDateTime' : 'editMilestoneDateTime').value;
            const label = document.getElementById(isNew ? 'newDateLabel' : 'editMilestoneDateLabel').value.trim();
            const year = document.getElementById(isNew ? 'newYear' : 'editMilestoneYear').value.trim();
            const dateText = date ? date.split('-').join(' . ') : year;
            const suffix = [time, label].filter(Boolean).join(' · ');
            return suffix ? `${dateText} — ${suffix}` : dateText;
        }

        function handleAddMilestone(e) {
            e.preventDefault();
            if (!requireStoryAdmin()) return;
            if (editorPreviewPending.new) {
                showToast('Wait for photos to finish preparing');
                return;
            }
            const mapPin = normalizeGoogleMapsPin(document.getElementById('newMapPin').value);
            if (mapPin === null) {
                showToast('Enter a Google Maps link or valid latitude, longitude coordinates');
                return;
            }
            const dateDisplay = formatDateDisplay('new');
            const year = document.getElementById('newYear').value.trim();
            const title = document.getElementById('newTitle').value.trim();
            const location = document.getElementById('newLocation').value.trim() || 'Our Favorite Place';
            const story = document.getElementById('newStory').value.trim();
            const images = editorPreviewImages.new.slice(0, 3);
            const imageSettings = normalizeImageSettings({
                galleryStyle: document.getElementById('newGalleryStyle').value,
                imageOrientation: document.getElementById('newImageOrientation').value,
                imageRotation: document.getElementById('newImageRotation').value,
                imageSkew: document.getElementById('newImageSkew').value,
                cardTilt: document.getElementById('newCardTilt').value
            });
            const cardAppearance = storyCardFormSettings.new || {
                colors: { ...STORY_CARD_DEFAULT_COLORS }, fonts: { heading: 'editorial', body: 'modern' }
            };

            const motifs = ['solstice', 'stars', 'rings', 'horizon', 'constellation'];
            const randomMotif = motifs[appState.milestones.length % motifs.length];

            appState.milestones.push({
                id: 'm_' + Date.now(),
                year,
                dateDisplay,
                title,
                location,
                mapUrl: mapPin,
                timelineSide: document.getElementById('newTimelineSide').value === 'right' ? 'right' : 'left',
                story,
                motif: randomMotif,
                image: null,
                images,
                galleryStyle: imageSettings.galleryStyle,
                imageOrientation: imageSettings.orientation,
                imageRotation: imageSettings.rotation,
                imageSkew: imageSettings.skew,
                cardTilt: imageSettings.cardTilt,
                storyCardColors: { ...cardAppearance.colors },
                storyCardFonts: { ...cardAppearance.fonts }
            });
            saveState();
            renderTimeline();
            document.getElementById('addMilestoneForm').reset();
            renderStoryCardFormAppearance('new');
            document.getElementById('newMapPinDetails').open = false;
            clearEditorPreviewImages('new');
            updateImagePreview('new');
            closeEditorModal();
            showToast('New memory added to timeline');
        }

        function handleSaveDetails(e) {
            e.preventDefault();
            if (!requireStoryAdmin()) return;
            appState.coupleNames = document.getElementById('editCoupleNames').value.trim() || 'You & Her';
            appState.signature = document.getElementById('editSignature').value.trim() || 'Always Yours';
            appState.heroSubtitle = document.getElementById('editHeroSubtitle').value.trim();
            appState.loveLetter = document.getElementById('editLoveLetter').value.trim();

            saveState();
            renderTimeline();
            closeEditorModal();
            showToast('Story details updated');
        }

        function renderManageList() {
            const list = document.getElementById('manageList');
            list.innerHTML = '';

            appState.milestones.forEach((m, idx) => {
                const row = document.createElement('div');
                row.className = 'manage-memory-row flex items-center justify-between gap-3 bg-obsidian/70 border border-cream/10 rounded-xl px-4 py-3';
                row.innerHTML = `
                    <div class="manage-memory-row__identity pr-4 min-w-0 flex-1">
                        <div class="text-[11px] font-mono text-rosegold">${escapeHtml(m.dateDisplay)}</div>
                        <div class="text-sm text-cream font-medium truncate">${escapeHtml(m.title)}</div>
                    </div>
                    <div class="manage-memory-row__actions flex items-center gap-1.5 shrink-0">
                        <button onclick="moveMilestone(${idx}, -1)" title="Move up" ${idx === 0 ? 'disabled' : ''} class="w-8 h-8 rounded-full border border-cream/10 text-sand hover:text-cream hover:border-rosegold/40 disabled:opacity-30 disabled:cursor-not-allowed">&uarr;</button>
                        <button onclick="moveMilestone(${idx}, 1)" title="Move down" ${idx === appState.milestones.length - 1 ? 'disabled' : ''} class="w-8 h-8 rounded-full border border-cream/10 text-sand hover:text-cream hover:border-rosegold/40 disabled:opacity-30 disabled:cursor-not-allowed">&darr;</button>
                        <button type="button" onclick="openMilestoneEdit(${idx})" class="memory-action-control memory-action-control--compact">Edit</button>
                        <button onclick="deleteMilestone(${idx})" class="text-xs px-3 py-1.5 rounded-full bg-red-500/10 text-red-300 hover:bg-red-500/20 transition-colors">Remove</button>
                    </div>
                `;
                list.appendChild(row);
            });
        }

        function openMilestoneEdit(index) {
            const milestone = appState.milestones[index];
            if (!milestone) return;

            const parsedDate = parseDateDisplay(milestone.dateDisplay);
            const storedYear = String(milestone.year || '');
            document.getElementById('editMilestoneIndex').value = index;
            document.getElementById('editMilestoneDateDate').value = parsedDate.date;
            document.getElementById('editMilestoneDateTime').value = parsedDate.time;
            document.getElementById('editMilestoneDateLabel').value = parsedDate.label;
            document.getElementById('editMilestoneYear').value = parsedDate.year || (/^\d{4}$/.test(storedYear) ? storedYear : '');
            document.getElementById('editMilestoneTitle').value = milestone.title || '';
            document.getElementById('editMilestoneLocation').value = milestone.location || '';
            document.getElementById('editMilestoneMapPin').value = milestone.mapUrl || '';
            document.getElementById('editMilestoneMapPinDetails').open = Boolean(milestone.mapUrl);
            document.getElementById('editTimelineSide').value = milestone.timelineSide === 'right' ? 'right' : 'left';
            document.getElementById('editMilestoneStory').value = milestone.story || '';
            const imageSettings = normalizeImageSettings(milestone);
            document.getElementById('editGalleryStyle').value = imageSettings.galleryStyle;
            document.getElementById('editImageOrientation').value = imageSettings.orientation;
            document.getElementById('editImageRotation').value = imageSettings.rotation;
            document.getElementById('editImageSkew').value = imageSettings.skew;
            document.getElementById('editCardTilt').value = imageSettings.cardTilt;
            renderStoryCardFormAppearance('edit', milestone);
            document.getElementById('editMilestonePhoto').value = '';
            clearEditorPreviewImages('edit');
            editorPreviewImages.edit = getMilestoneImages(milestone).slice(0, 3);
            selectImageStyle('edit', imageSettings.galleryStyle);
            selectImageOrientation('edit', imageSettings.orientation);
            updateImagePreview('edit');
            document.getElementById('removeMilestonePhotoBtn').classList.toggle('hidden', !getMilestoneImages(milestone).length);
            document.getElementById('editMilestoneForm').classList.remove('hidden');
            document.getElementById('editMilestoneForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function cancelMilestoneEdit() {
            document.getElementById('editMilestoneForm').classList.add('hidden');
            document.getElementById('editMilestoneForm').reset();
            clearEditorPreviewImages('edit');
        }

        function removeMilestonePhoto() {
            const index = Number(document.getElementById('editMilestoneIndex').value);
            const milestone = appState.milestones[index];
            if (!milestone) return;
            document.getElementById('editMilestonePhoto').value = '';
            clearEditorPreviewImages('edit');
            milestone.image = null;
            milestone.images = [];
            saveState();
            renderTimeline();
            renderManageList();
            document.getElementById('removeMilestonePhotoBtn').classList.add('hidden');
            updateImagePreview('edit');
            showToast('Memory media removed');
        }

        function handleSaveMilestone(e) {
            e.preventDefault();
            if (!requireStoryAdmin()) return;
            if (editorPreviewPending.edit) {
                showToast('Wait for photos to finish preparing');
                return;
            }
            const index = Number(document.getElementById('editMilestoneIndex').value);
            const milestone = appState.milestones[index];
            if (!milestone) return;
            const mapPin = normalizeGoogleMapsPin(document.getElementById('editMilestoneMapPin').value);
            if (mapPin === null) {
                showToast('Enter a Google Maps link or valid latitude, longitude coordinates');
                return;
            }

            const images = editorPreviewImages.edit.slice(0, 3);
            const imageSettings = normalizeImageSettings({
                galleryStyle: document.getElementById('editGalleryStyle').value,
                imageOrientation: document.getElementById('editImageOrientation').value,
                imageRotation: document.getElementById('editImageRotation').value,
                imageSkew: document.getElementById('editImageSkew').value,
                cardTilt: document.getElementById('editCardTilt').value
            });
            const cardAppearance = storyCardFormSettings.edit || {
                colors: normalizeStoryCardColors(milestone), fonts: normalizeStoryCardFonts(milestone)
            };
            milestone.dateDisplay = formatDateDisplay('edit');
            milestone.year = document.getElementById('editMilestoneYear').value.trim();
            milestone.title = document.getElementById('editMilestoneTitle').value.trim();
            milestone.location = document.getElementById('editMilestoneLocation').value.trim();
            milestone.mapUrl = mapPin;
            milestone.timelineSide = document.getElementById('editTimelineSide').value === 'right' ? 'right' : 'left';
            milestone.story = document.getElementById('editMilestoneStory').value.trim();
            milestone.galleryStyle = imageSettings.galleryStyle;
            milestone.imageOrientation = imageSettings.orientation;
            milestone.imageRotation = imageSettings.rotation;
            milestone.imageSkew = imageSettings.skew;
            milestone.cardTilt = imageSettings.cardTilt;
            milestone.storyCardColors = { ...cardAppearance.colors };
            milestone.storyCardFonts = { ...cardAppearance.fonts };
            milestone.images = images;
            milestone.image = null;

            saveState();
            renderTimeline();
            renderManageList();
            cancelMilestoneEdit();
            showToast('Memory updated');
        }

        function moveMilestone(index, direction) {
            if (!requireStoryAdmin()) return;
            const target = index + direction;
            if (target < 0 || target >= appState.milestones.length) return;
            cancelMilestoneEdit();
            const memory = appState.milestones.splice(index, 1)[0];
            appState.milestones.splice(target, 0, memory);
            saveState();
            renderTimeline();
            renderManageList();
            showToast(direction < 0 ? 'Memory moved up' : 'Memory moved down');
        }

        function deleteMilestone(index) {
            if (!requireStoryAdmin()) return;
            if (appState.milestones.length <= 1) {
                showToast('Keep at least one memory on the timeline');
                return;
            }
            cancelMilestoneEdit();
            appState.milestones.splice(index, 1);
            saveState();
            renderTimeline();
            renderManageList();
            showToast('Memory removed');
        }

        function resetToDefaultTimeline() {
            if (!requireStoryAdmin()) return;
            cancelMilestoneEdit();
            appState = JSON.parse(JSON.stringify(DEFAULT_DATA));
            saveState();
            renderTimeline();
            renderManageList();
            showToast('Reset to default timeline');
        }

        // Export a self-contained HTML file with all user's custom photos & edits baked in
        async function exportStandaloneHTML() {
            showToast('Preparing your webpage download…');
            try {
                const templateUrl = new URL(`${import.meta.env.BASE_URL}legacy-template.html`, window.location.href);
                const response = await fetch(templateUrl);
                if (!response.ok) throw new Error('Could not load the standalone webpage template.');
                const exportState = JSON.parse(JSON.stringify(appState, function (key, value) {
                    return key === 'src' && this.type === 'video' ? undefined : value;
                }));
                for (const milestone of exportState.milestones || []) {
                    if (!Array.isArray(milestone.images)) continue;
                    for (const media of milestone.images) {
                        if (!media || media.type !== 'video') continue;
                        const video = media.videoId ? await getStoredVideo(media.videoId) : null;
                        if (!video) throw new Error(`Could not load ${media.name || 'a video'} for export.`);
                        media.embeddedData = await readBlobAsDataUrl(video);
                        delete media.videoId;
                    }
                }
                let htmlContent = await response.text();
                htmlContent = htmlContent.replace(
                    /const DEFAULT_DATA = \{[\s\S]*?\n        \};/,
                    `const DEFAULT_DATA = ${JSON.stringify(exportState)};`
                );

                const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'our-story-2023-06-21.html';
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
                showToast('Downloaded your customized webpage!');
            } catch (error) {
                console.error('Could not export the customized webpage:', error);
                showToast(error.message || 'Could not export your webpage');
            }
        }

        function showToast(msg) {
            const toast = document.getElementById('toastNotification');
            document.getElementById('toastMessage').textContent = msg;
            toast.classList.remove('opacity-0', 'translate-y-4');
            setTimeout(() => {
                toast.classList.add('opacity-0', 'translate-y-4');
            }, 2800);
        }

        function escapeHtml(str) {
            if (!str) return '';
            return str
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        const INLINE_HANDLERS = {
            cancelMilestoneEdit,
            closeEditorModal,
            closePhotoViewer,
            deleteMilestone,
            exportStandaloneHTML,
            handleAddMilestone,
            handleMediaFileSelection,
            handleSaveDetails,
            handleSaveMilestone,
            loadBackgroundMusic,
            moveMilestone,
            navigatePhotoViewer,
            openEditorModal,
            openGoogleMapsPinPicker,
            openMilestoneEdit,
            openPhotoViewer,
            openStoryCardDetail,
            removeMilestonePhoto,
            removePreviewImage,
            removeCurrentMusicTrack,
            resetToDefaultTimeline,
            selectMusicTrack,
            selectImageOrientation,
            selectImageStyle,
            selectTimelineSide,
            setMusicVolume,
            setTheme,
            switchEditorTab,
            syncChapterYear,
            toggleBackgroundMusic,
            triggerHeartBurst,
            updateImagePreview,
            updateStoryCardColor,
            updateStoryCardFont,
            updateStoryCardFormColor,
            updateStoryCardFormFont,
            updateStoryCardSetting,
            toggleMusicDockCollapsed,
            saveTimelineNow
        };

        export function initializeLegacyTimeline() {
            Object.assign(window, INLINE_HANDLERS);
            document.documentElement.dataset.storyAdmin = String(isStoryAdmin());
            const stopMusicDock = initializeMusicDock();

            let active = true;
            let timerId = null;
            const backgroundMusic = document.getElementById('backgroundMusic');
            const handleAuthChange = async event => {
                storyAdminAccess = Boolean(event.detail?.isAdmin);
                document.documentElement.dataset.storyAdmin = String(storyAdminAccess);
                if (!storyAdminAccess) {
                    closeEditorModal();
                    return;
                }
                if (!firebaseConfigured) return;
                try {
                    const sharedState = await getFirebaseService().then(service => service.loadSharedTimeline());
                    if (sharedState && Array.isArray(sharedState.milestones)) applySharedState(sharedState);
                    else if (!sharedState) saveState();
                } catch (error) {
                    console.error('Could not load the shared timeline after admin sign-in:', error);
                    showToast('Admin is signed in, but Firebase rules still need the admin access update');
                }
            };
            window.addEventListener('our-story-auth-change', handleAuthChange);
            const handleMusicPlay = () => updateMusicButton(true);
            const handleMusicPause = () => updateMusicButton(false);
            const handleMusicError = () => {
                if (backgroundMusic.src) showToast('Could not load this audio file');
                updateMusicButton(false);
            };
            const handleRangeInput = event => {
                if (event.target instanceof HTMLInputElement && event.target.type === 'range') {
                    updateRangeProgress(event.target);
                }
            };
            const handleStoryCardLivePreview = event => {
                const form = event.target.closest?.('#addMilestoneForm, #editMilestoneForm');
                if (form) updateStoryCardLivePreview(form.id === 'addMilestoneForm' ? 'new' : 'edit');
            };

            const initialize = async () => {
                if (!firebaseConfigured) {
                    showToast('Cloud sharing is not configured; changes stay on this device');
                }
                if (firebaseConfigured) {
                    try {
                        const sharedState = await getFirebaseService().then(service => service.loadSharedTimeline());
                        if (sharedState && Array.isArray(sharedState.milestones) && !hasPendingSharedSync()) {
                            appState = {
                                ...JSON.parse(JSON.stringify(DEFAULT_DATA)),
                                ...sharedState,
                                milestones: sharedState.milestones
                            };
                        }
                    } catch (error) {
                        console.error('Could not load shared timeline from Firebase:', error);
                        showToast('Could not connect to the shared timeline');
                    }
                }
                const cardTiltMigrated = migrateDefaultCardTilt(appState);
                setTheme(COLOR_THEMES[appState.theme] ? appState.theme : 'rose', false);
                await hydrateSavedVideos();
                if (!active) return;
                backgroundMusic.addEventListener('play', handleMusicPlay);
                backgroundMusic.addEventListener('pause', handleMusicPause);
                backgroundMusic.addEventListener('error', handleMusicError);
                await restoreMusicLibrary();
                if (!active) return;
                if (cardTiltMigrated || hasPendingSharedSync()) saveState();
                else saveLocalState();

                ['new', 'edit'].forEach(prefix => {
                    document.getElementById(`${prefix}ImageRotation`).min = -IMAGE_ANGLE_LIMITS.rotation;
                    document.getElementById(`${prefix}ImageRotation`).max = IMAGE_ANGLE_LIMITS.rotation;
                    document.getElementById(`${prefix}ImageSkew`).min = -IMAGE_ANGLE_LIMITS.skew;
                    document.getElementById(`${prefix}ImageSkew`).max = IMAGE_ANGLE_LIMITS.skew;
                    document.getElementById(`${prefix}CardTilt`).min = -IMAGE_ANGLE_LIMITS.cardTilt;
                    document.getElementById(`${prefix}CardTilt`).max = IMAGE_ANGLE_LIMITS.cardTilt;
                });
                renderImagePresetControls();
                renderTimeline();
                syncRangeProgress();
                updateImagePreview('new');
                updateLiveTimers();
                timerId = window.setInterval(updateLiveTimers, 1000);
                window.addEventListener('scroll', handleScrollProgress, { passive: true });
                document.addEventListener('keydown', handleTimelineKeydown);
                document.addEventListener('input', handleRangeInput);
                document.addEventListener('input', handleStoryCardLivePreview);
                document.addEventListener('change', handleStoryCardLivePreview);
                handleScrollProgress();
                if (firebaseConfigured) {
                    const service = await getFirebaseService();
                    if (!active) return;
                    stopSharedTimeline = service.subscribeToSharedTimeline(
                        state => {
                            if (state) applySharedState(state);
                            else saveState();
                        },
                        error => {
                            console.error('Shared timeline listener failed:', error);
                            showToast('Live updates are unavailable');
                        },
                    );
                }
            };

            initialize().catch(error => {
                console.error('Could not initialize the timeline:', error);
                showToast('Could not initialize the timeline');
            });

            return () => {
                active = false;
                window.removeEventListener('our-story-auth-change', handleAuthChange);
                if (timerId !== null) window.clearInterval(timerId);
                backgroundMusic.removeEventListener('play', handleMusicPlay);
                backgroundMusic.removeEventListener('pause', handleMusicPause);
                backgroundMusic.removeEventListener('error', handleMusicError);
                window.removeEventListener('scroll', handleScrollProgress);
                document.removeEventListener('keydown', handleTimelineKeydown);
                document.removeEventListener('input', handleRangeInput);
                document.removeEventListener('input', handleStoryCardLivePreview);
                document.removeEventListener('change', handleStoryCardLivePreview);
                stopMusicDock();
                if (timelineObserver) timelineObserver.disconnect();
                if (stopSharedTimeline) stopSharedTimeline();
                if (sharedSaveTimer) clearTimeout(sharedSaveTimer);
                Object.keys(INLINE_HANDLERS).forEach(name => delete window[name]);
            };
        }
