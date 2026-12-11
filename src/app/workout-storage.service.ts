import { Injectable } from '@angular/core';
import { GymData, ProgressRecord, Routine, RoutineDay, RoutineExercise, RoutineMuscleGroup, WorkoutSet } from './models';

interface LegacyWorkoutEntry {
  id: string;
  date: string;
  muscle: string;
  exercise: string;
  sets: WorkoutSet[];
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class WorkoutStorageService {
  private readonly key = 'gym-tracker-data-v2';
  private readonly legacyKey = 'gym-tracker-workouts-v1';

  load(): GymData {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const parsed = JSON.parse(raw) as GymData;
        if (parsed && parsed.version === 2 && Array.isArray(parsed.routines) && Array.isArray(parsed.progress)) return parsed;
      }
      const legacyRaw = localStorage.getItem(this.legacyKey);
      if (legacyRaw) {
        const migrated = this.migrateLegacy(JSON.parse(legacyRaw) as LegacyWorkoutEntry[]);
        if (migrated) {
          this.save(migrated);
          return migrated;
        }
      }
    } catch { /* Start with an empty model if local data is invalid. */ }
    return { version: 2, routines: [], progress: [] };
  }

  save(data: GymData): void {
    localStorage.setItem(this.key, JSON.stringify(data));
  }

  migrateLegacyBackup(raw: unknown): GymData | null {
    return this.migrateLegacy(raw as LegacyWorkoutEntry[]);
  }

  export(data: GymData): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `gym-track-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  private migrateLegacy(entries: LegacyWorkoutEntry[]): GymData | null {
    if (!Array.isArray(entries) || !entries.length) return null;
    const valid = entries.filter(e => e && typeof e.id === 'string' && typeof e.date === 'string' && typeof e.muscle === 'string' && typeof e.exercise === 'string' && Array.isArray(e.sets));
    if (!valid.length) return null;
    const routineId = this.newId();
    const day: RoutineDay = { id: this.newId(), number: 1, muscleGroups: [] };
    const exerciseIds = new Map<string, string>();
    valid.forEach(entry => {
      const key = `${entry.muscle.toLowerCase()}::${entry.exercise.toLowerCase()}`;
      if (exerciseIds.has(key)) return;
      const exercise: RoutineExercise = { id: this.newId(), name: entry.exercise, active: false };
      exerciseIds.set(key, exercise.id);
      let group = day.muscleGroups.find(g => g.muscle === entry.muscle);
      if (!group) {
        group = { id: this.newId(), muscle: entry.muscle, exercises: [] };
        day.muscleGroups.push(group);
      }
      group.exercises.push(exercise);
    });
    const routine: Routine = { id: routineId, name: 'Historial anterior (migrado)', createdAt: valid.map(e => e.date).sort()[0], archivedAt: valid.map(e => e.date).sort().slice(-1)[0], days: [day] };
    const progress: ProgressRecord[] = valid.map(entry => ({
      id: entry.id || this.newId(), routineId, dayNumber: 1, muscle: entry.muscle,
      exerciseId: exerciseIds.get(`${entry.muscle.toLowerCase()}::${entry.exercise.toLowerCase()}`) || this.newId(),
      exerciseName: entry.exercise, date: entry.date,
      sets: entry.sets.map(set => ({ reps: Number(set.reps) || 0, weight: Number(set.weight) || 0 })), notes: entry.notes || ''
    }));
    return { version: 2, routines: [routine], progress };
  }

  private newId(): string { return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }
}
