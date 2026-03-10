import { Router, Request, Response } from 'express';
import {
  getAllPlaybooks,
  getPlaybookById,
  createPlaybook,
  updatePlaybook,
  deletePlaybook,
  addClause,
  updateClause,
  deleteClause,
  clonePlaybook,
} from '../services/playbookService';

const router = Router();

// GET /api/playbooks
router.get('/', (_req: Request, res: Response) => {
  try {
    const playbooks = getAllPlaybooks();
    res.json(playbooks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load playbooks' });
  }
});

// GET /api/playbooks/:id
router.get('/:id', (req: Request, res: Response) => {
  const playbook = getPlaybookById(req.params.id);
  if (!playbook) {
    res.status(404).json({ error: 'Playbook not found' });
    return;
  }
  res.json(playbook);
});

// POST /api/playbooks — create new custom playbook
router.post('/', (req: Request, res: Response) => {
  try {
    const playbook = createPlaybook(req.body);
    res.status(201).json(playbook);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to create playbook';
    res.status(400).json({ error: msg });
  }
});

// POST /api/playbooks/:id/clone — clone a playbook
router.post('/:id/clone', (req: Request, res: Response) => {
  try {
    const cloned = clonePlaybook(req.params.id);
    if (!cloned) {
      res.status(404).json({ error: 'Playbook not found' });
      return;
    }
    res.status(201).json(cloned);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to clone playbook';
    res.status(400).json({ error: msg });
  }
});

// PUT /api/playbooks/:id — update playbook metadata
router.put('/:id', (req: Request, res: Response) => {
  try {
    const updated = updatePlaybook(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Playbook not found' });
      return;
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to update playbook';
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/playbooks/:id
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const deleted = deletePlaybook(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Playbook not found' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to delete playbook';
    res.status(400).json({ error: msg });
  }
});

// POST /api/playbooks/:id/clauses — add clause
router.post('/:id/clauses', (req: Request, res: Response) => {
  try {
    const updated = addClause(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Playbook not found' });
      return;
    }
    res.status(201).json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to add clause';
    res.status(400).json({ error: msg });
  }
});

// PUT /api/playbooks/:id/clauses/:clauseId — update clause
router.put('/:id/clauses/:clauseId', (req: Request, res: Response) => {
  try {
    const updated = updateClause(req.params.id, req.params.clauseId, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Playbook or clause not found' });
      return;
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to update clause';
    res.status(400).json({ error: msg });
  }
});

// DELETE /api/playbooks/:id/clauses/:clauseId — delete clause
router.delete('/:id/clauses/:clauseId', (req: Request, res: Response) => {
  try {
    const updated = deleteClause(req.params.id, req.params.clauseId);
    if (!updated) {
      res.status(404).json({ error: 'Playbook or clause not found' });
      return;
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to delete clause';
    res.status(400).json({ error: msg });
  }
});

export default router;
