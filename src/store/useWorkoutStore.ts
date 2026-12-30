import { create } from 'zustand';

/**
 * Active Workout & Rest Timer store (Phase 3 engine hook-in point).
 * Kept lean and typed in Phase 1/2 so root layout & mini-bar slots require zero refactoring in Phase 3.
 */
interface RestTimerState {
  endTimestamp: number | null;
  totalDurationSeconds: number;
  notificationId: string | null;
}

interface ActiveWorkoutStoreState {
  activeWorkoutId: string | null;
  activeWorkoutName: string | null;
  startedAtIso: string | null;
  isMinimized: boolean;
  restTimer: RestTimerState;
  setMinimized: (minimized: boolean) => void;
}

export const useWorkoutStore = create<ActiveWorkoutStoreState>((set) => ({
  activeWorkoutId: null,
  activeWorkoutName: null,
  startedAtIso: null,
  isMinimized: false,
  restTimer: {
    endTimestamp: null,
    totalDurationSeconds: 0,
    notificationId: null,
  },
  setMinimized: (minimized: boolean) => set({ isMinimized: minimized }),
}));
