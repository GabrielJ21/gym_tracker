import { APP_CONFIG } from './config';

/**
 * Centralized user-facing UI strings (English default).
 * Keeping all copy in one structured dictionary makes switching to Romanian (or i18n) trivial.
 */
export const STRINGS = {
  appName: APP_CONFIG.APP_NAME,

  tabs: {
    workout: 'Workout',
    history: 'History',
    progress: 'Progress',
    settings: 'Settings',
  },

  common: {
    cancel: 'Cancel',
    save: 'Save',
    create: 'Create',
    delete: 'Delete',
    duplicate: 'Duplicate',
    edit: 'Edit',
    done: 'Done',
    close: 'Close',
    search: 'Search',
    all: 'All',
    clear: 'Clear',
    confirm: 'Confirm',
    loading: 'Loading...',
    optional: 'Optional',
    sets: 'sets',
    reps: 'reps',
    rest: 'Rest',
    exercises: 'exercises',
    exercise: 'exercise',
    neverPerformed: 'Never performed',
    lastPerformed: 'Last:',
  },

  workoutHub: {
    greetingSubtitle: 'Ready to train',
    quickStartTitle: 'Quick Start',
    startEmptyWorkout: 'Start Empty Workout',
    startEmptySubtitle: 'Log sets on the fly without a template',
    routinesTitle: 'My Routines',
    newRoutine: 'New Routine',
    browseExercises: 'Exercises',
    emptyRoutinesTitle: 'No routines yet',
    emptyRoutinesSubtitle:
      'Build a custom routine from ~70+ exercises or load proven starter splits in one tap.',
    loadStarterRoutines: 'Load Starter Routines (PPL + Upper/Lower)',
    starterLoadedBanner: '5 starter routines added (Push, Pull, Legs, Upper, Lower).',
    startRoutine: 'Start',
    deleteRoutineTitle: 'Delete Routine?',
    deleteRoutineBody: 'This routine will be archived. Past logged workouts are preserved.',
    phase3NoticeTitle: 'Active Workout Engine — Coming in Phase 3',
    phase3NoticeBody:
      'Your routine and exercises are saved in SQLite. Phase 3 unlocks the full Active Workout sheet, ghost values, rest timer, and PR tracking.',
  },

  routineEditor: {
    createTitle: 'New Routine',
    editTitle: 'Edit Routine',
    nameLabel: 'Routine Name',
    namePlaceholder: 'e.g., Push A — Heavy Chest & Triceps',
    descriptionLabel: 'Focus / Notes',
    descriptionPlaceholder: 'Optional notes or training focus',
    accentLabel: 'Card Accent',
    exercisesSection: 'Exercises',
    addExercise: 'Add Exercise',
    emptyExercisesTitle: 'No exercises added',
    emptyExercisesSubtitle: 'Tap "Add Exercise" to pick movements from the library.',
    targetSets: 'Sets',
    repMin: 'Min Reps',
    repMax: 'Max Reps',
    restSeconds: 'Rest (s)',
    supersetBadge: 'Superset',
    linkSuperset: 'Link in Superset',
    unlinkSuperset: 'Remove from Superset',
    linkSupersetModalTitle: 'Link in Superset',
    linkSupersetModalSubtitle: 'Select an exercise in this routine to pair back-to-back.',
    moveUp: 'Move Up',
    moveDown: 'Move Down',
    removeExercise: 'Remove Exercise',
    validationMissingName: 'Please enter a routine name.',
    validationNoExercises: 'Add at least one exercise to save this routine.',
  },

  exerciseLibrary: {
    title: 'Exercise Library',
    pickTitle: 'Select Exercises',
    searchPlaceholder: 'Search exercises, muscles, equipment...',
    customBadge: 'Custom',
    createCustom: 'Create Custom',
    addSelected: (count: number) => `Add ${count} ${count === 1 ? 'Exercise' : 'Exercises'}`,
    emptySearchTitle: 'No matching exercises',
    emptySearchSubtitle: 'Try clearing filters or create a custom exercise directly.',
    createModalTitle: 'New Custom Exercise',
    exerciseNameLabel: 'Exercise Name',
    exerciseNamePlaceholder: 'e.g., Pendlay Row, Bayesian Cable Curl',
    primaryMuscleLabel: 'Primary Muscle Group',
    secondaryMusclesLabel: 'Secondary Muscles (Optional)',
    equipmentLabel: 'Equipment',
    defaultRestLabel: 'Default Rest (seconds)',
    pinnedNoteLabel: 'Pinned Setup Note (Optional)',
    pinnedNotePlaceholder: 'e.g., Seat pin 4, 1s pause at full stretch',
    deleteCustomTitle: 'Delete Custom Exercise?',
    deleteCustomBody: 'This exercise will be hidden from future pickers.',
  },

  history: {
    title: 'History',
    comingSoonBadge: 'Coming in Phase 3 & 4',
    comingSoonTitle: 'Workout History & Consistency Heatmap',
    comingSoonBody:
      'Once the Active Workout Engine lands in Phase 3 and Analytics in Phase 4, your rolling 16-week consistency grid and full chronological session logs will appear here.',
  },

  progress: {
    title: 'Progress',
    comingSoonBadge: 'Coming in Phase 4',
    comingSoonTitle: 'Strength Curves, Volume Balance & Bodyweight',
    comingSoonBody:
      'Weekly hard sets per muscle group, Epley 1RM / Top-Set / Session Volume SVG charts, and your 7-day moving-average bodyweight tracker unlock in Phase 4.',
  },

  settings: {
    title: 'Settings',
    appearanceSection: 'Appearance & Theme',
    appearanceSubtitle: 'Dynamic semantic tokens persisted offline in SQLite.',
    preferencesSection: 'Workout Preferences',
    unitLabel: 'Weight Unit',
    rirLabel: 'Show RIR Column',
    rirSubtitle: 'Display Reps in Reserve input during active workouts',
    plateSection: 'Plate Calculator & Inventory',
    dataSection: 'Data Portability & Backup',
    phase4Badge: 'Phase 3 / 4',
    phase4SettingsNote:
      'Plate inventory customization, JSON full backup/restore, and CSV spreadsheet export are wired in Phases 3 & 4.',
    aboutSection: 'System Status',
    offlineReady: 'Offline-First SQLite Engine Active',
  },
} as const;
