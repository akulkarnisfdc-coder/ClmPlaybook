import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Playbook, PlaybookClause } from '../types';

const DATA_DIR = path.join(__dirname, '..', 'data');
const CUSTOM_DIR = path.join(DATA_DIR, 'custom');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(CUSTOM_DIR)) fs.mkdirSync(CUSTOM_DIR, { recursive: true });
}

function readPlaybookFile(filePath: string): Playbook | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Playbook;
  } catch {
    return null;
  }
}

export function getAllPlaybooks(): Playbook[] {
  ensureDirs();
  const playbooks: Playbook[] = [];

  // Built-in playbooks
  const builtInFiles = ['fca-playbook.json', 'dpa-playbook.json', 'nda-playbook.json', 'msa-playbook.json'];
  for (const file of builtInFiles) {
    const p = readPlaybookFile(path.join(DATA_DIR, file));
    if (p) playbooks.push(p);
  }

  // Custom playbooks
  if (fs.existsSync(CUSTOM_DIR)) {
    const files = fs.readdirSync(CUSTOM_DIR).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const p = readPlaybookFile(path.join(CUSTOM_DIR, file));
      if (p) playbooks.push(p);
    }
  }

  return playbooks;
}

export function getPlaybookById(id: string): Playbook | null {
  ensureDirs();

  // Try built-in first
  const builtInFiles = ['fca-playbook.json', 'dpa-playbook.json', 'nda-playbook.json', 'msa-playbook.json'];
  for (const file of builtInFiles) {
    const p = readPlaybookFile(path.join(DATA_DIR, file));
    if (p && p.id === id) return p;
  }

  // Try custom
  const customFile = path.join(CUSTOM_DIR, `${id}.json`);
  if (fs.existsSync(customFile)) {
    return readPlaybookFile(customFile);
  }

  return null;
}

export function createPlaybook(data: Partial<Playbook>): Playbook {
  ensureDirs();
  const now = new Date().toISOString();
  const playbook: Playbook = {
    id: uuidv4(),
    name: data.name || 'Untitled Playbook',
    description: data.description || '',
    version: '1.0.0',
    createdAt: now,
    updatedAt: now,
    isBuiltIn: false,
    clauses: data.clauses || [],
  };

  fs.writeFileSync(
    path.join(CUSTOM_DIR, `${playbook.id}.json`),
    JSON.stringify(playbook, null, 2)
  );
  return playbook;
}

export function updatePlaybook(id: string, data: Partial<Playbook>): Playbook | null {
  ensureDirs();
  const existing = getPlaybookById(id);
  if (!existing) return null;
  if (existing.isBuiltIn) throw new Error('Cannot modify built-in playbooks');

  const updated: Playbook = {
    ...existing,
    ...data,
    id,
    isBuiltIn: false,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(CUSTOM_DIR, `${id}.json`),
    JSON.stringify(updated, null, 2)
  );
  return updated;
}

export function deletePlaybook(id: string): boolean {
  const existing = getPlaybookById(id);
  if (!existing) return false;
  if (existing.isBuiltIn) throw new Error('Cannot delete built-in playbooks');

  const filePath = path.join(CUSTOM_DIR, `${id}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
}

export function addClause(playbookId: string, clauseData: Partial<PlaybookClause>): Playbook | null {
  const playbook = getPlaybookById(playbookId);
  if (!playbook) return null;

  // For built-in playbooks, create a copy in custom
  let target = playbook;
  if (playbook.isBuiltIn) {
    // Make an editable copy
    target = createPlaybook({
      name: `${playbook.name} (Custom)`,
      description: playbook.description,
      clauses: [...playbook.clauses],
    });
  }

  const clause: PlaybookClause = {
    id: uuidv4(),
    name: clauseData.name || 'Untitled Clause',
    description: clauseData.description || '',
    requirementText: clauseData.requirementText || '',
    fallbackText: clauseData.fallbackText || '',
    severity: clauseData.severity || 'minor',
    category: clauseData.category || 'general',
    keywords: clauseData.keywords || [],
  };

  target.clauses.push(clause);
  return updatePlaybook(target.id, { clauses: target.clauses });
}

export function updateClause(
  playbookId: string,
  clauseId: string,
  clauseData: Partial<PlaybookClause>
): Playbook | null {
  const playbook = getPlaybookById(playbookId);
  if (!playbook) return null;
  if (playbook.isBuiltIn) throw new Error('Cannot modify built-in playbook clauses directly. Clone it first.');

  const idx = playbook.clauses.findIndex((c) => c.id === clauseId);
  if (idx === -1) return null;

  playbook.clauses[idx] = { ...playbook.clauses[idx], ...clauseData, id: clauseId };
  return updatePlaybook(playbookId, { clauses: playbook.clauses });
}

export function deleteClause(playbookId: string, clauseId: string): Playbook | null {
  const playbook = getPlaybookById(playbookId);
  if (!playbook) return null;
  if (playbook.isBuiltIn) throw new Error('Cannot modify built-in playbook clauses directly. Clone it first.');

  playbook.clauses = playbook.clauses.filter((c) => c.id !== clauseId);
  return updatePlaybook(playbookId, { clauses: playbook.clauses });
}

export function clonePlaybook(id: string): Playbook | null {
  const existing = getPlaybookById(id);
  if (!existing) return null;

  return createPlaybook({
    name: `${existing.name} (Copy)`,
    description: existing.description,
    clauses: existing.clauses.map((c) => ({ ...c, id: uuidv4() })),
  });
}
