import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { MUSCLES, WorkoutEntry, WorkoutSet } from './models';
import { WorkoutStorageService } from './workout-storage.service';

Chart.register(...registerables);

type Tab = 'dashboard' | 'register' | 'history' | 'progress';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit, OnDestroy {
  @ViewChild('progressChart') chartCanvas?: ElementRef<HTMLCanvasElement>;

  muscles = MUSCLES;
  entries: WorkoutEntry[] = [];
  activeTab: Tab = 'dashboard';
  today = this.localDate(new Date());
  selectedDate = this.today;
  selectedMuscle = 'Pecho';
  exercise = '';
  notes = '';
  sets: WorkoutSet[] = [{ reps: 10, weight: 0 }, { reps: 10, weight: 0 }, { reps: 10, weight: 0 }];
  editingId: string | null = null;
  filterMuscle = '';
  filterExercise = '';
  progressMuscle = '';
  progressExercise = '';
  chartMetric: 'weight' | 'reps' = 'weight';
  message = '';
  private chart?: Chart;
  private messageTimer?: ReturnType<typeof setTimeout>;

  constructor(private storage: WorkoutStorageService) {}

  ngOnInit(): void {
    this.entries = this.storage.load().sort((a, b) => b.date.localeCompare(a.date));
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
    if (this.messageTimer) clearTimeout(this.messageTimer);
  }

  get filteredEntries(): WorkoutEntry[] {
    return this.entries.filter(e =>
      (!this.filterMuscle || e.muscle === this.filterMuscle) &&
      (!this.filterExercise || e.exercise.toLowerCase().includes(this.filterExercise.toLowerCase()))
    ).sort((a, b) => b.date.localeCompare(a.date));
  }

  get exerciseOptions(): string[] {
    const source = this.entries.filter(e => !this.progressMuscle || e.muscle === this.progressMuscle);
    return [...new Set(source.map(e => e.exercise))].sort((a, b) => a.localeCompare(b));
  }

  get totalSessions(): number { return new Set(this.entries.map(e => e.date)).size; }
  get totalExercises(): number { return this.entries.length; }
  get totalVolume(): number {
    return this.entries.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + set.reps * set.weight, 0), 0);
  }
  get recentEntries(): WorkoutEntry[] { return this.entries.slice(0, 5); }

  setTab(tab: Tab): void {
    this.activeTab = tab;
    if (tab === 'progress') setTimeout(() => this.updateChart(), 0);
  }

  saveEntry(): void {
    const exercise = this.exercise.trim();
    if (!exercise) { this.notify('Ingresá el nombre del ejercicio.'); return; }
    if (this.sets.some(s => !Number.isFinite(s.reps) || s.reps < 0 || !Number.isFinite(s.weight) || s.weight < 0)) {
      this.notify('Revisá las repeticiones y los pesos.'); return;
    }
    const entry: WorkoutEntry = {
      id: this.editingId || this.newId(),
      date: this.selectedDate,
      muscle: this.selectedMuscle,
      exercise,
      sets: this.sets.map(s => ({ reps: Number(s.reps), weight: Number(s.weight) })),
      notes: this.notes.trim()
    };
    if (this.editingId) {
      this.entries = this.entries.map(e => e.id === this.editingId ? entry : e);
      this.notify('Registro actualizado.');
    } else {
      this.entries = [entry, ...this.entries];
      this.notify('Entrenamiento guardado.');
    }
    this.persist();
    this.resetForm();
    this.setTab('history');
  }

  editEntry(entry: WorkoutEntry): void {
    this.editingId = entry.id;
    this.selectedDate = entry.date;
    this.selectedMuscle = entry.muscle;
    this.exercise = entry.exercise;
    this.sets = entry.sets.map(s => ({ ...s }));
    this.notes = entry.notes || '';
    this.setTab('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  deleteEntry(entry: WorkoutEntry): void {
    if (!confirm(`¿Eliminar ${entry.exercise} del ${this.formatDate(entry.date)}?`)) return;
    this.entries = this.entries.filter(e => e.id !== entry.id);
    this.persist();
    this.notify('Registro eliminado.');
  }

  resetForm(): void {
    this.editingId = null;
    this.selectedDate = this.localDate(new Date());
    this.selectedMuscle = 'Pecho';
    this.exercise = '';
    this.notes = '';
    this.sets = [{ reps: 10, weight: 0 }, { reps: 10, weight: 0 }, { reps: 10, weight: 0 }];
  }

  chooseProgressExercise(name: string): void {
    this.progressExercise = name;
    this.updateChart();
  }

  updateChart(): void {
    if (!this.chartCanvas) return;
    const data = this.entries
      .filter(e => e.exercise === this.progressExercise && (!this.progressMuscle || e.muscle === this.progressMuscle))
      .sort((a, b) => a.date.localeCompare(b.date));
    const labels = data.map(e => this.formatDate(e.date));
    const values = data.map(e => this.chartMetric === 'weight'
      ? Math.max(...e.sets.map(s => s.weight))
      : Math.max(...e.sets.map(s => s.reps)));
    this.chart?.destroy();
    const config: ChartConfiguration = {
      type: 'line',
      data: { labels, datasets: [{
        label: this.chartMetric === 'weight' ? 'Peso máximo por sesión (kg)' : 'Repeticiones máximas por sesión',
        data: values, borderColor: '#48d99c', backgroundColor: 'rgba(72,217,156,.13)',
        fill: true, tension: .35, pointRadius: 4, pointBackgroundColor: '#48d99c'
      }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#b9c7d9' } } },
        scales: {
          x: { ticks: { color: '#91a0b5' }, grid: { color: 'rgba(145,160,181,.10)' } },
          y: { beginAtZero: true, ticks: { color: '#91a0b5' }, grid: { color: 'rgba(145,160,181,.10)' } }
        }
      }
    };
    this.chart = new Chart(this.chartCanvas.nativeElement, config);
  }

  get progressEntries(): WorkoutEntry[] {
    return this.entries.filter(e => e.exercise === this.progressExercise && (!this.progressMuscle || e.muscle === this.progressMuscle))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  get bestWeight(): number {
    const all = this.progressEntries.flatMap(e => e.sets.map(s => s.weight));
    return all.length ? Math.max(...all) : 0;
  }
  get bestReps(): number {
    const all = this.progressEntries.flatMap(e => e.sets.map(s => s.reps));
    return all.length ? Math.max(...all) : 0;
  }

  onProgressMuscleChange(): void {
    const options = this.exerciseOptions;
    if (!options.includes(this.progressExercise)) this.progressExercise = options[0] || '';
    setTimeout(() => this.updateChart(), 0);
  }

  storageExport(): void { this.storage.export(this.entries); }
  
  importBackup(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkoutEntry[];
        if (!Array.isArray(parsed) || !parsed.every(e => e && typeof e.id === 'string' && typeof e.exercise === 'string' && Array.isArray(e.sets) && e.sets.length === 3)) {
          throw new Error('Formato inválido');
        }
        if (!confirm(`Se van a reemplazar los ${this.entries.length} registros actuales por ${parsed.length} registros del respaldo. ¿Continuar?`)) return;
        this.entries = parsed;
        this.persist();
        this.notify('Respaldo importado.');
      } catch { this.notify('No se pudo importar: el archivo no tiene el formato esperado.'); }
      input.value = '';
    };
    reader.readAsText(file);
  }

  formatDate(date: string): string {
    if (!date) return '';
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  formatNumber(value: number): string { return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(value); }
  trackById(_: number, entry: WorkoutEntry): string { return entry.id; }
  private persist(): void { this.entries.sort((a, b) => b.date.localeCompare(a.date)); this.storage.save(this.entries); }
  private localDate(date: Date): string {
    const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  private newId(): string { return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }
  private notify(message: string): void {
    this.message = message;
    if (this.messageTimer) clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => this.message = '', 2800);
  }
}
