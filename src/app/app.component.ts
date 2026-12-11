import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { GymData, MUSCLES, ProgressRecord, Routine, RoutineDay, RoutineExercise, RoutineMuscleGroup, WorkoutSet } from './models';
import { WorkoutStorageService } from './workout-storage.service';

Chart.register(...registerables);

type Tab = 'dashboard' | 'routine' | 'register' | 'history' | 'progress';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit, OnDestroy {
  @ViewChild('progressChart') chartCanvas?: ElementRef<HTMLCanvasElement>;

  muscles = MUSCLES;
  data: GymData = { version: 2, routines: [], progress: [] };
  activeTab: Tab = 'dashboard';
  today = this.localDate(new Date());
  selectedDate = this.today;
  selectedDayId = '';
  selectedExerciseId = '';
  sets: WorkoutSet[] = this.defaultSets();
  notes = '';
  filterMuscle = '';
  filterExercise = '';
  historyShowArchived = true;
  progressExerciseId = '';
  chartMetric: 'weight' | 'reps' | 'sets' = 'weight';
  newRoutineName = '';
  newDayNumber = 1;
  newMuscle = 'Pecho';
  newExerciseName = '';
  message = '';
  private chart?: Chart;
  private messageTimer?: ReturnType<typeof setTimeout>;

  constructor(private storage: WorkoutStorageService) {}

  ngOnInit(): void {
    this.data = this.storage.load();
    if (this.activeRoutine) this.selectedDayId = this.activeRoutine.days[0]?.id || '';
    this.ensureSelectedExercise();
    this.loadLatestSets();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    if (this.messageTimer) clearTimeout(this.messageTimer);
  }

  get activeRoutine(): Routine | undefined {
    return this.data.routines.find(r => !r.archivedAt);
  }

  get archivedRoutines(): Routine[] {
    return this.data.routines.filter(r => !!r.archivedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get selectedDay(): RoutineDay | undefined {
    return this.activeRoutine?.days.find(d => d.id === this.selectedDayId);
  }

  get activeExercises(): Array<{ exercise: RoutineExercise; muscle: string }> {
    const result: Array<{ exercise: RoutineExercise; muscle: string }> = [];
    (this.selectedDay?.muscleGroups || []).forEach(group => group.exercises.filter(e => e.active).forEach(exercise => result.push({ exercise, muscle: group.muscle })));
    return result;
  }

  get selectedExercise(): { exercise: RoutineExercise; muscle: string } | undefined {
    return this.activeExercises.find(x => x.exercise.id === this.selectedExerciseId);
  }

  get allExerciseInstances(): Array<{ id: string; label: string; routineName: string; muscle: string }> {
    const result: Array<{ id: string; label: string; routineName: string; muscle: string }> = [];
    this.data.routines.forEach(routine => routine.days.forEach(day => day.muscleGroups.forEach(group => group.exercises.forEach(ex => {
      if (this.data.progress.some(p => p.exerciseId === ex.id)) {
        result.push({ id: ex.id, label: `${ex.name} · Día ${day.number} · ${group.muscle}`, routineName: routine.name, muscle: group.muscle });
      }
    }))));
    this.data.progress.forEach(p => {
      if (!result.some(x => x.id === p.exerciseId)) result.push({ id: p.exerciseId, label: `${p.exerciseName} · Día ${p.dayNumber} · ${p.muscle}`, routineName: this.data.routines.find(r => r.id === p.routineId)?.name || 'Rutina archivada', muscle: p.muscle });
    });
    return result.sort((a, b) => a.label.localeCompare(b.label));
  }

  get filteredHistory(): ProgressRecord[] {
    return this.data.progress.filter(p =>
      (!this.filterMuscle || p.muscle === this.filterMuscle) &&
      (!this.filterExercise || p.exerciseName.toLowerCase().includes(this.filterExercise.toLowerCase())) &&
      (this.historyShowArchived || this.data.routines.some(r => r.id === p.routineId && !r.archivedAt))
    ).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }

  get progressRecords(): ProgressRecord[] {
    return this.data.progress.filter(p => p.exerciseId === this.progressExerciseId).sort((a, b) => a.date.localeCompare(b.date));
  }

  get totalSessions(): number { return new Set(this.data.progress.map(p => p.date)).size; }
  get totalProgressRecords(): number { return this.data.progress.length; }
  get totalVolume(): number {
    return this.data.progress.reduce((sum, p) => sum + p.sets.reduce((s, set) => s + set.reps * set.weight, 0), 0);
  }
  get recentRecords(): ProgressRecord[] { return this.data.progress.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5); }
  get bestWeight(): number {
    const values = this.progressRecords.flatMap(p => p.sets.map(s => s.weight));
    return values.length ? Math.max(...values) : 0;
  }
  get bestReps(): number {
    const values = this.progressRecords.flatMap(p => p.sets.map(s => s.reps));
    return values.length ? Math.max(...values) : 0;
  }

  setTab(tab: Tab): void {
    this.activeTab = tab;
    if (tab === 'progress') setTimeout(() => this.updateChart(), 0);
  }

  createFirstRoutine(): void {
    const name = this.newRoutineName.trim() || 'Rutina inicial';
    const routine: Routine = { id: this.newId(), name, createdAt: this.today, archivedAt: null, days: [this.makeDay(1)] };
    this.data.routines.unshift(routine);
    this.newRoutineName = '';
    this.selectedDayId = routine.days[0].id;
    this.persist();
    this.setTab('routine');
    this.notify('Rutina creada. Ahora agregá grupos musculares y ejercicios.');
  }

  createNewRoutine(): void {
    if (!confirm('Se archivará la rutina actual. Su historial se conservará y no se mezclará con la nueva. ¿Continuar?')) return;
    const old = this.activeRoutine;
    if (old) old.archivedAt = this.today;
    const name = this.newRoutineName.trim() || `Rutina ${this.data.routines.length + 1}`;
    const routine: Routine = { id: this.newId(), name, createdAt: this.today, archivedAt: null, days: [this.makeDay(1)] };
    this.data.routines.unshift(routine);
    this.newRoutineName = '';
    this.selectedDayId = routine.days[0].id;
    this.selectedExerciseId = '';
    this.sets = this.defaultSets();
    this.notes = '';
    this.persist();
    this.setTab('routine');
    this.notify('Nueva rutina creada. La anterior quedó archivada.');
  }

  addDay(): void {
    const routine = this.activeRoutine;
    if (!routine) return;
    const next = routine.days.reduce((max, day) => Math.max(max, day.number), 0) + 1;
    const day = this.makeDay(next);
    routine.days.push(day);
    this.selectedDayId = day.id;
    this.persist();
  }

  selectDay(dayId: string): void {
    this.selectedDayId = dayId;
    this.selectedExerciseId = '';
    this.sets = this.defaultSets();
    this.notes = '';
    this.ensureSelectedExercise();
    this.loadLatestSets();
  }

  addExercise(): void {
    const routine = this.activeRoutine;
    const day = this.selectedDay;
    const name = this.newExerciseName.trim();
    if (!routine || !day || !name) { this.notify('Seleccioná un día e ingresá el nombre del ejercicio.'); return; }
    let group = day.muscleGroups.find(g => g.muscle === this.newMuscle);
    if (!group) {
      group = { id: this.newId(), muscle: this.newMuscle, exercises: [] };
      day.muscleGroups.push(group);
    }
    if (group.exercises.some(e => e.active && e.name.toLowerCase() === name.toLowerCase())) {
      this.notify('Ese ejercicio ya existe en ese grupo muscular y día.'); return;
    }
    const exercise: RoutineExercise = { id: this.newId(), name, active: true };
    group.exercises.push(exercise);
    this.newExerciseName = '';
    this.selectedExerciseId = exercise.id;
    this.sets = this.defaultSets();
    this.notes = '';
    this.persist();
    this.notify('Ejercicio agregado a la rutina.');
  }

  deactivateExercise(exercise: RoutineExercise): void {
    if (!confirm(`Se quitará "${exercise.name}" de la rutina actual. Su historial se conservará. ¿Continuar?`)) return;
    exercise.active = false;
    if (this.selectedExerciseId === exercise.id) {
      this.selectedExerciseId = '';
      this.sets = this.defaultSets();
      this.notes = '';
    }
    this.persist();
    this.notify('Ejercicio quitado de la rutina. El historial se conservó.');
  }

  restoreExercise(exercise: RoutineExercise): void {
    exercise.active = true;
    this.persist();
    this.notify('Ejercicio restaurado en la rutina.');
  }

  selectExercise(exerciseId: string): void {
    this.selectedExerciseId = exerciseId;
    this.loadLatestSets();
  }

  addSet(): void { this.sets.push({ reps: 10, weight: 0 }); }
  removeSet(index: number): void {
    if (this.sets.length <= 1) return;
    this.sets.splice(index, 1);
  }

  loadLatestSets(): void {
    const selected = this.selectedExercise;
    if (!selected) { this.sets = this.defaultSets(); this.notes = ''; return; }
    const latest = this.data.progress.filter(p => p.exerciseId === selected.exercise.id).sort((a, b) => b.date.localeCompare(a.date))[0];
    this.sets = latest ? latest.sets.map(s => ({ ...s })) : this.defaultSets();
    this.notes = '';
  }

  saveProgress(): void {
    const selected = this.selectedExercise;
    if (!selected) { this.notify('Primero seleccioná un ejercicio de la rutina.'); return; }
    if (!this.selectedDate) { this.notify('Ingresá la fecha del entrenamiento.'); return; }
    if (!this.sets.length || this.sets.some(s => !Number.isFinite(Number(s.reps)) || Number(s.reps) < 0 || !Number.isFinite(Number(s.weight)) || Number(s.weight) < 0)) {
      this.notify('Revisá las repeticiones y los pesos de las series.'); return;
    }
    const routine = this.activeRoutine;
    if (!routine || !this.selectedDay) return;
    const existing = this.data.progress.find(p => p.exerciseId === selected.exercise.id && p.date === this.selectedDate);
    const record: ProgressRecord = {
      id: existing?.id || this.newId(), routineId: routine.id, dayNumber: this.selectedDay.number,
      muscle: selected.muscle, exerciseId: selected.exercise.id, exerciseName: selected.exercise.name,
      date: this.selectedDate, sets: this.sets.map(s => ({ reps: Number(s.reps), weight: Number(s.weight) })), notes: this.notes.trim()
    };
    if (existing) this.data.progress = this.data.progress.map(p => p.id === existing.id ? record : p);
    else this.data.progress.unshift(record);
    this.persist();
    this.notify(existing ? 'Progreso de esa fecha actualizado.' : 'Progreso guardado en el historial.');
    this.setTab('history');
  }

  editProgress(record: ProgressRecord): void {
    const routine = this.data.routines.find(r => r.id === record.routineId);
    if (!routine || routine.archivedAt) {
      this.notify('Esta rutina está archivada. El historial se puede consultar, pero no modificar desde aquí.');
      return;
    }
    this.selectedDayId = routine.days.find(d => d.number === record.dayNumber)?.id || routine.days[0]?.id || '';
    this.selectedExerciseId = record.exerciseId;
    this.selectedDate = record.date;
    this.sets = record.sets.map(s => ({ ...s }));
    this.notes = record.notes;
    this.setTab('register');
  }

  progressChanges(record: ProgressRecord): string[] {
    const previous = this.data.progress
      .filter(p => p.exerciseId === record.exerciseId && p.date < record.date)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!previous) return ['Primer registro de este ejercicio.'];
    const changes: string[] = [];
    record.sets.forEach((set, index) => {
      const oldSet = previous.sets[index];
      if (!oldSet) {
        changes.push(`Serie ${index + 1}: nueva (${set.reps} reps · ${this.formatNumber(set.weight)} kg)`);
        return;
      }
      const parts: string[] = [];
      const repsDiff = set.reps - oldSet.reps;
      const weightDiff = set.weight - oldSet.weight;
      if (repsDiff !== 0) parts.push(`${repsDiff > 0 ? '+' : ''}${repsDiff} reps`);
      if (weightDiff !== 0) parts.push(`${weightDiff > 0 ? '+' : ''}${this.formatNumber(weightDiff)} kg`);
      changes.push(parts.length ? `Serie ${index + 1}: ${parts.join(' · ')}` : `Serie ${index + 1}: sin cambios`);
    });
    if (previous.sets.length > record.sets.length) {
      changes.push(`Se quitaron ${previous.sets.length - record.sets.length} serie(s).`);
    }
    return changes;
  }

  deleteProgress(record: ProgressRecord): void {
    if (!confirm(`¿Eliminar el registro de ${record.exerciseName} del ${this.formatDate(record.date)}?`)) return;
    this.data.progress = this.data.progress.filter(p => p.id !== record.id);
    this.persist();
    this.notify('Registro histórico eliminado.');
  }

  updateChart(): void {
    if (!this.chartCanvas) return;
    const records = this.progressRecords;
    const labels = records.map(p => this.formatDate(p.date));
    if (!records.length) { this.chart?.destroy(); this.chart = undefined; return; }
    const palette = ['#48d99c', '#72b7ff', '#c19aff', '#ffbd69', '#ff7f96', '#5bd4d0', '#d4df72', '#b0a8ff'];
    const datasets = this.chartMetric === 'sets'
      ? [{ label: 'Cantidad de series', data: records.map(p => p.sets.length), borderColor: palette[0], backgroundColor: 'rgba(72,217,156,.13)', fill: true, tension: .3, pointRadius: 4 }]
      : Array.from({ length: Math.max(...records.map(p => p.sets.length)) }, (_, index) => ({
          label: `Serie ${index + 1}`,
          data: records.map(p => p.sets[index] ? (this.chartMetric === 'weight' ? p.sets[index].weight : p.sets[index].reps) : null),
          borderColor: palette[index % palette.length],
          backgroundColor: palette[index % palette.length],
          fill: false,
          tension: .3,
          pointRadius: 4,
          spanGaps: false
        }));
    const config: ChartConfiguration<'line'> = {
      type: 'line',
      data: { labels, datasets },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#b9c7d9' } } }, scales: { x: { ticks: { color: '#91a0b5' }, grid: { color: 'rgba(145,160,181,.10)' } }, y: { beginAtZero: true, ticks: { color: '#91a0b5' }, grid: { color: 'rgba(145,160,181,.10)' } } } }
    };
    this.chart?.destroy();
    this.chart = new Chart(this.chartCanvas.nativeElement, config);
  }

  onProgressExerciseChange(): void { setTimeout(() => this.updateChart(), 0); }

  exportBackup(): void { this.storage.export(this.data); }

  importBackup(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result)) as unknown;
        let parsed: GymData;
        if (raw && typeof raw === 'object' && (raw as GymData).version === 2 && Array.isArray((raw as GymData).routines) && Array.isArray((raw as GymData).progress)) {
          parsed = raw as GymData;
        } else {
          const migrated = this.storage.migrateLegacyBackup(raw);
          if (!migrated) throw new Error('Formato inválido');
          parsed = migrated;
        }
        if (!confirm(`Se reemplazarán los datos actuales por ${parsed.routines.length} rutinas y ${parsed.progress.length} registros históricos. ¿Continuar?`)) return;
        this.data = parsed;
        this.selectedDayId = this.activeRoutine?.days[0]?.id || '';
        this.selectedExerciseId = '';
        this.persist();
        this.notify('Respaldo importado.');
      } catch { this.notify('No se pudo importar: el archivo no tiene un formato reconocido.'); }
      input.value = '';
    };
    reader.readAsText(file);
  }

  formatDate(date: string): string {
    if (!date) return '';
    const parts = date.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  formatNumber(value: number): string { return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(value); }
  trackById(_: number, item: { id: string }): string { return item.id; }
  routineName(id: string): string { return this.data.routines.find(r => r.id === id)?.name || 'Rutina archivada'; }
  getRoutineExercise(id: string): RoutineExercise | undefined {
    for (const routine of this.data.routines) for (const day of routine.days) for (const group of day.muscleGroups) {
      const found = group.exercises.find(e => e.id === id);
      if (found) return found;
    }
    return undefined;
  }

  private ensureSelectedExercise(): void {
    if (!this.activeExercises.some(x => x.exercise.id === this.selectedExerciseId)) this.selectedExerciseId = this.activeExercises[0]?.exercise.id || '';
  }
  private makeDay(number: number): RoutineDay { return { id: this.newId(), number, muscleGroups: [] }; }
  private defaultSets(): WorkoutSet[] { return [{ reps: 10, weight: 0 }, { reps: 10, weight: 0 }, { reps: 10, weight: 0 }]; }
  private persist(): void {
    this.data.progress.sort((a, b) => b.date.localeCompare(a.date));
    this.storage.save(this.data);
  }
  private localDate(date: Date): string {
    const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  private newId(): string { return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }
  private notify(message: string): void {
    this.message = message;
    if (this.messageTimer) clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => this.message = '', 3000);
  }
}
