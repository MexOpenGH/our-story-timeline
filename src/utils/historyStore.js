const DATABASE_NAME = 'our-timeline-history';
const STORE_NAME = 'snapshots';

let databasePromise;

export function serializeState(state) {
  return JSON.stringify(state, function (key, value) {
    if (this.type === 'video' && (key === 'src' || key === 'embeddedData')) return undefined;
    return value;
  });
}

export function serializeStateForComparison(state) {
  return JSON.stringify(state, function (key, value) {
    if (this.type === 'video' && ['src', 'videoId', 'embeddedData'].includes(key)) return undefined;
    return value;
  });
}

function getChangedRecordIdentifiers(previous, next) {
  const identifiers = new Set();
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);

  keys.forEach((key) => {
    if (key !== 'milestones' && JSON.stringify(previous[key]) !== JSON.stringify(next[key])) {
      identifiers.add(`timeline:${key}`);
    }
  });

  const previousMilestones = new Map((previous.milestones || []).map((item) => [item.id, item]));
  const nextMilestones = new Map((next.milestones || []).map((item) => [item.id, item]));
  new Set([...previousMilestones.keys(), ...nextMilestones.keys()]).forEach((id) => {
    if (JSON.stringify(previousMilestones.get(id)) !== JSON.stringify(nextMilestones.get(id))) {
      identifiers.add(`milestone:${id}`);
    }
  });

  const previousOrder = (previous.milestones || []).map((item) => item.id).join('\u0000');
  const nextOrder = (next.milestones || []).map((item) => item.id).join('\u0000');
  if (previousOrder !== nextOrder) identifiers.add('timeline:milestone-order');
  if (!identifiers.size) identifiers.add('timeline');
  return [...identifiers];
}

function openHistoryDatabase() {
  if (!window.indexedDB) {
    return Promise.reject(new Error('Version history is not available in this browser.'));
  }
  if (databasePromise) return databasePromise;

  const requestPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || new Error('Could not open version history.'));
    request.onblocked = () => reject(new Error('Version history is blocked by another open page.'));
  });

  databasePromise = requestPromise.catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

function storeSnapshot(snapshot) {
  return openHistoryDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).add(snapshot);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
          reject(transaction.error || new Error('Could not archive the previous version.'));
        transaction.onabort = () =>
          reject(transaction.error || new Error('Archiving the previous version was cancelled.'));
      }),
  );
}

export async function archivePreviousVersion(previousSerialized, nextSerialized) {
  const previousData = JSON.parse(previousSerialized);
  const nextData = JSON.parse(nextSerialized);
  const changedRecordIdentifiers = getChangedRecordIdentifiers(previousData, nextData);
  const id =
    window.crypto && typeof window.crypto.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : `snapshot_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  await storeSnapshot({
    id,
    recordIdentifier:
      changedRecordIdentifiers.length === 1 ? changedRecordIdentifiers[0] : 'timeline',
    changedRecordIdentifiers,
    timestamp: new Date().toISOString(),
    previousData,
  });
}
