import { SeminarProject, SeminarResult } from './types';

const STORAGE_KEY = 'seminar-architect-projects';

function load(): SeminarProject[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function save(projects: SeminarProject[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

export function getProjects(): SeminarProject[] {
  return load().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getProject(id: string): SeminarProject | undefined {
  return load().find(p => p.id === id);
}

export function saveProject(project: Omit<SeminarProject, 'id' | 'createdAt' | 'updatedAt'>): SeminarProject {
  const projects = load();
  const now = new Date().toISOString();
  const newProject: SeminarProject = {
    ...project,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  projects.push(newProject);
  save(projects);
  return newProject;
}

export function updateProject(id: string, updates: Partial<SeminarProject>): SeminarProject | undefined {
  const projects = load();
  const idx = projects.findIndex(p => p.id === id);
  if (idx === -1) return undefined;
  projects[idx] = { ...projects[idx], ...updates, updatedAt: new Date().toISOString() };
  save(projects);
  return projects[idx];
}

export function deleteProject(id: string) {
  const projects = load().filter(p => p.id !== id);
  save(projects);
}

export function duplicateProject(id: string): SeminarProject | undefined {
  const projects = load();
  const source = projects.find(p => p.id === id);
  if (!source) return undefined;
  const now = new Date().toISOString();
  const copy: SeminarProject = {
    ...JSON.parse(JSON.stringify(source)),
    id: crypto.randomUUID(),
    name: source.name + ' (コピー)',
    createdAt: now,
    updatedAt: now,
  };
  projects.push(copy);
  save(projects);
  return copy;
}

export function exportProjects(): string {
  return JSON.stringify(load());
}

export function importProjects(json: string) {
  const incoming: SeminarProject[] = JSON.parse(json);
  const existing = load();
  const existingIds = new Set(existing.map(p => p.id));
  const merged = [...existing, ...incoming.filter(p => !existingIds.has(p.id))];
  save(merged);
}

export function getPastResults(): { projectName: string; result: SeminarResult }[] {
  return load()
    .filter(p => p.result && p.result.attendees > 0)
    .map(p => ({ projectName: p.name, result: p.result! }));
}

// LP Builderのデータを読み取る
export function getLpBuilderProjects(): { id: string; name: string; concept: Record<string, string> }[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem('lp-builder-projects');
  if (!raw) return [];
  try {
    const projects = JSON.parse(raw);
    return projects.map((p: Record<string, unknown>) => ({
      id: p.id as string,
      name: p.name as string,
      concept: p.concept as Record<string, string>,
    }));
  } catch {
    return [];
  }
}
