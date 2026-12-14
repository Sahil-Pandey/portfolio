import { createStore } from 'zustand/vanilla';

const figures = ['firefighter', 'tycoon', 'architect', 'player'] as const;
const storageKey = 'otl-game-v1';
const soundKey = 'otl-sound';

type Figure = typeof figures[number];
type Preferences = { unlocked: Figure[]; recruiter: boolean };

interface GameState extends Preferences {
  activeLevel: string | null;
  sound: boolean;
  announcement: Figure | null;
  visit: (id: string) => void;
  setActiveLevel: (id: string | null) => void;
  setRecruiter: (enabled: boolean) => void;
  setSound: (enabled: boolean) => void;
  dismissAnnouncement: () => void;
}

function readPreferences(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    const unlocked = stored?.unlocked ?? JSON.parse(localStorage.getItem('otl-figures-v1') ?? '[]');
    const recruiter = stored?.recruiter ?? JSON.parse(localStorage.getItem('otl-recruiter-v1') ?? 'false');

    return {
      unlocked: Array.isArray(unlocked) ? figures.filter(id => unlocked.includes(id)) : [],
      recruiter: recruiter === true,
    };
  } catch {
    return { unlocked: [], recruiter: false };
  }
}

function readSound() {
  try {
    return localStorage.getItem(soundKey) !== '0';
  } catch {
    return true;
  }
}

export function createGameStore() {
  const store = createStore<GameState>()((set) => ({
    ...readPreferences(),
    activeLevel: null,
    sound: readSound(),
    announcement: null,
    visit: (id) => {
      const figure = figures.find(candidate => candidate === id);
      if (!figure) return;

      set(state => state.unlocked.includes(figure) ? state : {
        unlocked: [...state.unlocked, figure],
        announcement: state.recruiter ? null : figure,
      });
    },
    setActiveLevel: activeLevel => set({ activeLevel }),
    setRecruiter: recruiter => set({ recruiter, announcement: null }),
    setSound: sound => set({ sound }),
    dismissAnnouncement: () => set({ announcement: null }),
  }));

  store.subscribe(({ unlocked, recruiter }, before) => {
    if (unlocked === before.unlocked && recruiter === before.recruiter) return;

    try {
      localStorage.setItem(storageKey, JSON.stringify({ unlocked, recruiter }));
    } catch {
      // Runtime state still works when storage is blocked or full.
    }
  });

  store.subscribe(({ sound }, before) => {
    if (sound === before.sound) return;
    try {
      localStorage.setItem(soundKey, sound ? '1' : '0');
    } catch {
      // Preference just won't persist.
    }
  });

  return store;
}

export type GameStore = ReturnType<typeof createGameStore>;
