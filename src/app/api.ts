import { create } from 'zustand';

export type Format = '3d' | '2d' | 'flow' | 'sim' | 'slide';

export interface Topic {
  id: string;
  topic: string;
  format: Format;
  why: string;
  pages: number[];
  steps: string[];
  selected: boolean;
  notes: string;
}

export interface LessonItem {
  id: string;
  type: 'scene' | 'slide';
  sceneId?: string;
  page?: number;
  title: string;
  format?: Format;
}

export interface Lesson {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  source: { type: 'pdf' | 'prompt' | 'demo'; prompt: string; note: string; pageCount: number; fileName?: string };
  status: 'draft' | 'planning' | 'map' | 'ready';
  map: { title: string; summary: string; topics: Topic[] } | null;
  items: LessonItem[];
}

export interface SceneMeta {
  id: string;
  title: string;
  format: Format;
  status?: 'generating' | 'refining' | 'ready' | 'error';
  error?: string;
  lessonId?: string;
  hasCode: boolean;
  reference?: boolean;
  hasThumb?: boolean;
  subject?: string;
  level?: string;
  origin?: string;
  entry?: { subject?: string; level?: string };
  history?: { role: 'ai' | 'teacher'; text: string; at: number }[];
  notes?: string;
  updatedAt?: string;
}

export interface Job {
  id: string;
  kind: 'plan' | 'scene' | 'refine';
  title: string;
  lessonId?: string;
  sceneId?: string;
  status: 'queued' | 'running' | 'done' | 'error';
  log: { kind: 'say' | 'tool'; text: string; at: number }[];
  error?: string;
  startedAt?: number;
  endedAt?: number;
}

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `${res.status} ${res.statusText}`);
  return data as T;
}

export const api = {
  lessons: () => req<Lesson[]>('GET', '/api/lessons'),
  lesson: (id: string) => req<Lesson>('GET', `/api/lessons/${id}`),
  createLesson: (b: { title?: string; prompt?: string; note?: string; sourceType: 'pdf' | 'prompt' }) => req<Lesson>('POST', '/api/lessons', b),
  updateLesson: (id: string, b: Partial<Pick<Lesson, 'title' | 'map' | 'items'>>) => req<Lesson>('PUT', `/api/lessons/${id}`, b),
  uploadPages: (id: string, pages: { n: number; png: string; text: string }[], fileName?: string) =>
    req<{ count: number }>('POST', `/api/lessons/${id}/pages`, { pages, fileName }),
  plan: (id: string) => req<Job>('POST', `/api/lessons/${id}/plan`),
  build: (id: string) => req<Lesson>('POST', `/api/lessons/${id}/build`),
  scenes: () => req<SceneMeta[]>('GET', '/api/scenes'),
  scene: (id: string) => req<SceneMeta>('GET', `/api/scenes/${id}`),
  refine: (id: string, message: string) => req<Job>('POST', `/api/scenes/${id}/refine`, { message }),
  retry: (id: string) => req<Job>('POST', `/api/scenes/${id}/retry`),
};

// ------------------------------------------------------------------ live store

interface Store {
  jobs: Record<string, Job>;
  scenes: Record<string, SceneMeta>;
  lessons: Record<string, Lesson>;
  connected: boolean;
  setLesson(l: Lesson): void;
  setScene(s: SceneMeta): void;
  refreshScenes(): Promise<void>;
}

export const useStore = create<Store>((set) => ({
  jobs: {},
  scenes: {},
  lessons: {},
  connected: false,
  setLesson: (l) => set((s) => ({ lessons: { ...s.lessons, [l.id]: l } })),
  setScene: (sc) => set((s) => ({ scenes: { ...s.scenes, [sc.id]: { ...s.scenes[sc.id], ...sc } } })),
  refreshScenes: async () => {
    const list = await api.scenes();
    set({ scenes: Object.fromEntries(list.map((x) => [x.id, x])) });
  },
}));

let source: EventSource | null = null;
export function connectEvents() {
  if (source) return;
  source = new EventSource('/api/events');
  source.onopen = () => useStore.setState({ connected: true });
  source.onerror = () => useStore.setState({ connected: false });
  source.onmessage = (ev) => {
    const e = JSON.parse(ev.data);
    if (e.type === 'hello') useStore.setState({ jobs: Object.fromEntries((e.jobs as Job[]).map((j) => [j.id, j])) });
    else if (e.type === 'job') useStore.setState((s) => ({ jobs: { ...s.jobs, [e.job.id]: e.job } }));
    else if (e.type === 'lesson') useStore.getState().setLesson(e.lesson);
    else if (e.type === 'scene') useStore.getState().setScene(e.scene);
  };
  void useStore.getState().refreshScenes();
}

export const FORMAT_LABEL: Record<Format, string> = {
  '3d': '3D model',
  '2d': 'Animated diagram',
  flow: 'Flow diagram',
  sim: 'Simulation',
  slide: 'Keep slide',
};
