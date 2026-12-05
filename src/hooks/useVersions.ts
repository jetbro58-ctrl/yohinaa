import { useCallback, useEffect, useState } from 'react';
import { load, save } from '@/lib/storage';
import { uid } from '@/lib/types';

export type VersionSource = 'you' | 'hina' | 'agent' | 'restore';

export interface Version<T> {
  id: string;
  label: string;
  source: VersionSource;
  at: number;
  data: T;
}

const LIMIT = 40;

/** Named checkpoints per project, kept on this device. */
export function useVersions<T>(storageKey: string, projectId: string) {
  const [all, setAll] = useState<Record<string, Version<T>[]>>(() => load(storageKey, {}));

  useEffect(() => {
    const t = setTimeout(() => save(storageKey, all), 300);
    return () => clearTimeout(t);
  }, [all, storageKey]);

  const list = all[projectId] ?? [];

  const checkpoint = useCallback(
    (data: T, label: string, source: VersionSource = 'you') =>
      setAll((m) => {
        const prev = m[projectId] ?? [];
        if (prev[0] && JSON.stringify(prev[0].data) === JSON.stringify(data)) return m;
        const v: Version<T> = { id: uid(), label: label.slice(0, 120), source, at: Date.now(), data: structuredClone(data) };
        return { ...m, [projectId]: [v, ...prev].slice(0, LIMIT) };
      }),
    [projectId],
  );

  const rename = useCallback(
    (id: string, label: string) => setAll((m) => ({ ...m, [projectId]: (m[projectId] ?? []).map((v) => (v.id === id ? { ...v, label: label.slice(0, 120) } : v)) })),
    [projectId],
  );

  const remove = useCallback((id: string) => setAll((m) => ({ ...m, [projectId]: (m[projectId] ?? []).filter((v) => v.id !== id) })), [projectId]);

  return { list, checkpoint, rename, remove };
}

export type VersionsApi<T> = ReturnType<typeof useVersions<T>>;

export const ago = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
