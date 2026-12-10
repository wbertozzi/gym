export interface WorkoutSet {
  reps: number;
  weight: number;
}

export interface WorkoutEntry {
  id: string;
  date: string;
  muscle: string;
  exercise: string;
  sets: WorkoutSet[];
  notes: string;
}

export const MUSCLES = [
  'Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps',
  'Piernas', 'Glúteos', 'Abdominales', 'Antebrazos'
];
