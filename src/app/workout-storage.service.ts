import { Injectable } from '@angular/core';
import { WorkoutEntry } from './models';

@Injectable({ providedIn: 'root' })
export class WorkoutStorageService {
  private readonly key = 'gym-tracker-workouts-v1';

  load(): WorkoutEntry[] {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as WorkoutEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  save(entries: WorkoutEntry[]): void {
    localStorage.setItem(this.key, JSON.stringify(entries));
  }

  export(entries: WorkoutEntry[]): void {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `gym-tracker-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}
