export interface WorkoutSet {
  reps: number;
  weight: number;
}

export interface RoutineExercise {
  id: string;
  name: string;
  active: boolean;
}

export interface RoutineMuscleGroup {
  id: string;
  muscle: string;
  exercises: RoutineExercise[];
}

export interface RoutineDay {
  id: string;
  number: number;
  muscleGroups: RoutineMuscleGroup[];
}

export interface Routine {
  id: string;
  name: string;
  createdAt: string;
  archivedAt: string | null;
  days: RoutineDay[];
}

/** A dated snapshot of the working sets for one occurrence of an exercise in a routine day. */
export interface ProgressRecord {
  id: string;
  routineId: string;
  dayNumber: number;
  muscle: string;
  exerciseId: string;
  exerciseName: string;
  date: string;
  sets: WorkoutSet[];
  notes: string;
}

export interface GymData {
  version: 2;
  routines: Routine[];
  progress: ProgressRecord[];
}

export const MUSCLES = [
  'Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps',
  'Piernas', 'Glúteos', 'Abdominales', 'Antebrazos'
];
