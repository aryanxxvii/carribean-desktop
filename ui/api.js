export const readOnly = import.meta.env.MODE === 'library';
export const native = !readOnly && Boolean(window.carribean);

const librarySource = 'https://raw.githubusercontent.com/aryanxxvii/carribean-library/carribean-library/carribean-library.json';

async function readPublicLibrary() {
  let response;
  try {
    response = await fetch(librarySource, { cache: 'no-cache', signal: AbortSignal.timeout(5500) });
    if (!response.ok) throw new Error('Public library unavailable.');
  } catch {
    // The hosted site proxies the same public branch when direct GitHub access fails.
    response = await fetch('./catalog.json', { cache: 'no-cache', signal: AbortSignal.timeout(12000) });
  }
  if (!response.ok) throw new Error('Could not load the published library.');
  const snapshot = await response.json();
  if (snapshot?.version !== 1 || !snapshot.films || Array.isArray(snapshot.films) || typeof snapshot.films !== 'object') {
    throw new Error('The published library has an unsupported format.');
  }
  return {
    films: Object.entries(snapshot.films).map(([id, { value, file }]) => ({
      ...value, id, file, watched: snapshot.watched?.[id]?.value === true, onDisk: true
    }))
  };
}

export async function call(action, payload) {
  if (readOnly) {
    if (action === 'snapshot') return readPublicLibrary();
    throw new Error('This library is read-only.');
  }
  if (native) {
    const result = await window.carribean.call(action, payload);
    if (result.error) throw new Error(result.error);
    return result.value;
  }
  const response = await fetch('./api/library', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Carribean': 'local' },
    body: JSON.stringify({ action, payload })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Caribbean could not reach the local library.');
  return result;
}

export const asset = (file) => /^https:\/\//i.test(file || '')
  ? file : file ? import.meta.env.BASE_URL + file : '';
