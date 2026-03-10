import { useState, useEffect } from 'react';
import {
  BookOpen, Plus, Edit2, Trash2, ChevronDown, ChevronRight,
  Copy, X, Save, AlertTriangle, CheckCircle, Loader2, Lock, Tag
} from 'lucide-react';
import {
  fetchPlaybooks, createPlaybook, updatePlaybook, deletePlaybook,
  addClause, updateClause, deleteClause, clonePlaybook
} from '../services/api';
import { Playbook, PlaybookClause, ClauseSeverity, ClauseCategory } from '../types';

const SEVERITY_OPTIONS: ClauseSeverity[] = ['critical', 'major', 'minor'];
const CATEGORY_OPTIONS: ClauseCategory[] = ['regulatory', 'data_protection', 'liability', 'termination', 'financial', 'governance', 'operational', 'general'];

const SEVERITY_COLORS: Record<ClauseSeverity, string> = {
  critical: 'text-red-400 bg-red-400/10 border-red-400/20',
  major: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
  minor: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
};

interface ClauseFormData {
  name: string;
  description: string;
  requirementText: string;
  fallbackText: string;
  severity: ClauseSeverity;
  category: ClauseCategory;
  keywords: string;
}

const EMPTY_CLAUSE: ClauseFormData = {
  name: '', description: '', requirementText: '', fallbackText: '',
  severity: 'major', category: 'general', keywords: '',
};

interface PlaybookFormData { name: string; description: string }

function ClauseForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Partial<PlaybookClause>;
  onSave: (data: ClauseFormData) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<ClauseFormData>({
    name: initial?.name || '',
    description: initial?.description || '',
    requirementText: initial?.requirementText || '',
    fallbackText: initial?.fallbackText || '',
    severity: initial?.severity || 'major',
    category: initial?.category || 'general',
    keywords: initial?.keywords?.join(', ') || '',
  });

  const set = (k: keyof ClauseFormData, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4 p-4 bg-dark-600 rounded-xl border border-white/10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-white/50 mb-1 block">Clause Name *</label>
          <input
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Governing Law"
            className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-white/50 mb-1 block">Severity</label>
            <select
              value={form.severity}
              onChange={(e) => set('severity', e.target.value)}
              className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500/50"
            >
              {SEVERITY_OPTIONS.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-white/50 mb-1 block">Category</label>
            <select
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500/50"
            >
              {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-white/50 mb-1 block">Description</label>
        <input
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="Brief description of what this clause checks"
          className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-white/50 mb-1 block">Requirement Text *</label>
        <textarea
          value={form.requirementText}
          onChange={(e) => set('requirementText', e.target.value)}
          placeholder="Describe exactly what the contract must contain to satisfy this clause. Claude will check the contract against this requirement."
          rows={4}
          className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50 resize-y"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-white/50 mb-1 block">Fallback Language</label>
        <textarea
          value={form.fallbackText}
          onChange={(e) => set('fallbackText', e.target.value)}
          placeholder="Suggested contract language to insert if the clause fails. Shown in analysis results."
          rows={3}
          className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50 resize-y"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-white/50 mb-1 block">Keywords (comma-separated)</label>
        <input
          value={form.keywords}
          onChange={(e) => set('keywords', e.target.value)}
          placeholder="e.g. governing law, jurisdiction, English law"
          className="w-full bg-dark-500 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50"
        />
        <p className="text-xs text-white/25 mt-1">Used to route relevant contract sections to this clause</p>
      </div>

      <div className="flex gap-2 justify-end">
        <button onClick={onCancel} className="px-4 py-2 rounded-lg bg-dark-500 hover:bg-dark-400 text-sm text-white/60 transition-colors border border-white/10">
          Cancel
        </button>
        <button
          onClick={() => onSave(form)}
          disabled={saving || !form.name.trim() || !form.requirementText.trim()}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed text-sm text-white font-medium transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Clause
        </button>
      </div>
    </div>
  );
}

export default function PlaybooksPage() {
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [expandedClauses, setExpandedClauses] = useState<Set<string>>(new Set());
  const [editingClauseId, setEditingClauseId] = useState<string | null>(null);
  const [addingClause, setAddingClause] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [creatingPlaybook, setCreatingPlaybook] = useState(false);
  const [newPbForm, setNewPbForm] = useState<PlaybookFormData>({ name: '', description: '' });
  const [editingPlaybookMeta, setEditingPlaybookMeta] = useState(false);
  const [deletingPlaybookId, setDeletingPlaybookId] = useState<string | null>(null);

  useEffect(() => {
    loadPlaybooks();
  }, []);

  async function loadPlaybooks() {
    try {
      const data = await fetchPlaybooks();
      setPlaybooks(data);
      if (!selected && data.length > 0) setSelected(data[0].id);
    } catch { /* ignore */ }
  }

  function showMsg(type: 'success' | 'error', text: string) {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  }

  const activePlaybook = playbooks.find((p) => p.id === selected);

  async function handleClone(id: string) {
    setSaving(true);
    try {
      const cloned = await clonePlaybook(id);
      await loadPlaybooks();
      setSelected(cloned.id);
      showMsg('success', `Cloned as "${cloned.name}"`);
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Clone failed');
    } finally { setSaving(false); }
  }

  async function handleDeletePlaybook(id: string) {
    setSaving(true);
    try {
      await deletePlaybook(id);
      await loadPlaybooks();
      setSelected(playbooks.find((p) => p.id !== id)?.id ?? null);
      setDeletingPlaybookId(null);
      showMsg('success', 'Playbook deleted');
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Delete failed');
    } finally { setSaving(false); }
  }

  async function handleCreatePlaybook() {
    if (!newPbForm.name.trim()) return;
    setSaving(true);
    try {
      const pb = await createPlaybook({ name: newPbForm.name, description: newPbForm.description });
      await loadPlaybooks();
      setSelected(pb.id);
      setCreatingPlaybook(false);
      setNewPbForm({ name: '', description: '' });
      showMsg('success', `Playbook "${pb.name}" created`);
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Create failed');
    } finally { setSaving(false); }
  }

  async function handleAddClause(data: ClauseFormData) {
    if (!selected) return;
    setSaving(true);
    try {
      const keywords = data.keywords.split(',').map((k) => k.trim()).filter(Boolean);
      const updated = await addClause(selected, { ...data, keywords });
      setPlaybooks((prev) => prev.map((p) => p.id === updated.id ? updated : p));
      setSelected(updated.id);
      setAddingClause(false);
      showMsg('success', 'Clause added');
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Failed to add clause');
    } finally { setSaving(false); }
  }

  async function handleUpdateClause(clauseId: string, data: ClauseFormData) {
    if (!selected) return;
    setSaving(true);
    try {
      const keywords = data.keywords.split(',').map((k) => k.trim()).filter(Boolean);
      const updated = await updateClause(selected, clauseId, { ...data, keywords });
      setPlaybooks((prev) => prev.map((p) => p.id === updated.id ? updated : p));
      setEditingClauseId(null);
      showMsg('success', 'Clause updated');
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Failed to update clause');
    } finally { setSaving(false); }
  }

  async function handleDeleteClause(clauseId: string) {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await deleteClause(selected, clauseId);
      setPlaybooks((prev) => prev.map((p) => p.id === updated.id ? updated : p));
      showMsg('success', 'Clause deleted');
    } catch (e) {
      showMsg('error', e instanceof Error ? e.message : 'Failed to delete clause');
    } finally { setSaving(false); }
  }

  function toggleClause(id: string) {
    setExpandedClauses((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <div className="min-h-full flex">
      {/* Left sidebar: playbook list */}
      <div className="w-72 flex-shrink-0 bg-dark-900 border-r border-white/5 flex flex-col h-screen sticky top-0">
        <div className="px-4 py-4 border-b border-white/5 flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Playbooks</span>
          <button
            onClick={() => setCreatingPlaybook(true)}
            className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors"
          >
            <Plus className="w-3 h-3" /> New
          </button>
        </div>

        {/* New playbook form */}
        {creatingPlaybook && (
          <div className="px-3 py-3 border-b border-white/5 space-y-2">
            <input
              autoFocus
              value={newPbForm.name}
              onChange={(e) => setNewPbForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Playbook name"
              className="w-full bg-dark-600 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50"
            />
            <input
              value={newPbForm.description}
              onChange={(e) => setNewPbForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Description (optional)"
              className="w-full bg-dark-600 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-500/50"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setCreatingPlaybook(false); setNewPbForm({ name: '', description: '' }); }}
                className="flex-1 py-1.5 rounded-lg bg-dark-500 text-xs text-white/50 border border-white/10"
              >Cancel</button>
              <button
                onClick={handleCreatePlaybook}
                disabled={!newPbForm.name.trim() || saving}
                className="flex-1 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-40 text-xs text-white font-medium transition-colors"
              >Create</button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-2">
          {playbooks.map((pb) => (
            <button
              key={pb.id}
              onClick={() => { setSelected(pb.id); setAddingClause(false); setEditingClauseId(null); }}
              className={`w-full text-left px-4 py-3 transition-all ${
                selected === pb.id ? 'bg-brand-500/10 border-r-2 border-brand-500' : 'hover:bg-white/3'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white truncate">{pb.name}</span>
                {pb.isBuiltIn && <Lock className="w-3 h-3 text-white/20 flex-shrink-0" />}
              </div>
              <div className="text-xs text-white/30 mt-0.5">{pb.clauses.length} clauses</div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: playbook detail */}
      <div className="flex-1 overflow-y-auto p-8">
        {!activePlaybook ? (
          <div className="text-center py-20 text-white/30">Select or create a playbook</div>
        ) : (
          <div className="max-w-3xl space-y-6">
            {/* Playbook header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-xl font-bold text-white">{activePlaybook.name}</h1>
                  {activePlaybook.isBuiltIn && (
                    <span className="text-xs px-2 py-0.5 rounded bg-brand-500/20 text-brand-400 border border-brand-500/20">Built-in</span>
                  )}
                </div>
                <p className="text-sm text-white/40 mt-1">{activePlaybook.description}</p>
                <p className="text-xs text-white/20 mt-1">v{activePlaybook.version} · {activePlaybook.clauses.length} clauses</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleClone(activePlaybook.id)}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-dark-600 hover:bg-dark-500 border border-white/10 text-xs text-white/60 transition-colors"
                >
                  <Copy className="w-3 h-3" /> Clone
                </button>
                {!activePlaybook.isBuiltIn && (
                  <button
                    onClick={() => setDeletingPlaybookId(activePlaybook.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-400/10 hover:bg-red-400/20 border border-red-400/20 text-xs text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                )}
              </div>
            </div>

            {/* Built-in notice */}
            {activePlaybook.isBuiltIn && (
              <div className="flex items-start gap-2 text-xs text-white/40 bg-dark-700 border border-white/8 rounded-lg px-3 py-2">
                <Lock className="w-3 h-3 mt-0.5 flex-shrink-0" />
                <span>This is a built-in playbook and cannot be edited. Clone it to make modifications.</span>
              </div>
            )}

            {/* Toast */}
            {msg && (
              <div className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm border ${
                msg.type === 'success'
                  ? 'bg-green-400/10 border-green-400/20 text-green-400'
                  : 'bg-red-400/10 border-red-400/20 text-red-400'
              }`}>
                {msg.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {msg.text}
              </div>
            )}

            {/* Add clause button */}
            {!activePlaybook.isBuiltIn && !addingClause && (
              <button
                onClick={() => setAddingClause(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-white/15 hover:border-brand-500/40 text-sm text-white/40 hover:text-brand-400 w-full justify-center transition-all"
              >
                <Plus className="w-4 h-4" /> Add New Clause
              </button>
            )}

            {/* Add clause form */}
            {addingClause && !activePlaybook.isBuiltIn && (
              <ClauseForm
                onSave={handleAddClause}
                onCancel={() => setAddingClause(false)}
                saving={saving}
              />
            )}

            {/* Clause list */}
            <div className="space-y-2">
              {activePlaybook.clauses.length === 0 ? (
                <div className="text-center py-12 text-white/20 text-sm">
                  No clauses yet. Add a clause above to get started.
                </div>
              ) : (
                activePlaybook.clauses.map((clause, idx) => (
                  <div key={clause.id} className="rounded-xl border border-white/8 bg-dark-700/60">
                    <div className="flex items-center gap-3 px-4 py-3">
                      <span className="text-xs text-white/20 w-5 flex-shrink-0">{idx + 1}</span>
                      <button
                        onClick={() => toggleClause(clause.id)}
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-white">{clause.name}</span>
                            <span className={`text-xs px-1.5 py-0.5 rounded border ${SEVERITY_COLORS[clause.severity]}`}>
                              {clause.severity}
                            </span>
                            <span className="text-xs text-white/25 capitalize">{clause.category.replace('_', ' ')}</span>
                          </div>
                          {!expandedClauses.has(clause.id) && (
                            <p className="text-xs text-white/30 mt-0.5 truncate">{clause.description || clause.requirementText}</p>
                          )}
                        </div>
                        {expandedClauses.has(clause.id) ? <ChevronDown className="w-4 h-4 text-white/30 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-white/30 flex-shrink-0" />}
                      </button>
                      {!activePlaybook.isBuiltIn && editingClauseId !== clause.id && (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => setEditingClauseId(clause.id)}
                            className="p-1.5 rounded-lg hover:bg-white/8 text-white/30 hover:text-white/60 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteClause(clause.id)}
                            className="p-1.5 rounded-lg hover:bg-red-400/10 text-white/30 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {expandedClauses.has(clause.id) && editingClauseId !== clause.id && (
                      <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3 ml-8">
                        <div>
                          <div className="text-xs font-semibold text-white/40 mb-1">Requirement</div>
                          <p className="text-sm text-white/60">{clause.requirementText}</p>
                        </div>
                        {clause.fallbackText && (
                          <div>
                            <div className="text-xs font-semibold text-white/40 mb-1">Fallback Language</div>
                            <p className="text-sm text-white/50 bg-dark-600 rounded-lg p-3 border border-white/5">{clause.fallbackText}</p>
                          </div>
                        )}
                        {clause.keywords.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-white/40 mb-1 flex items-center gap-1">
                              <Tag className="w-3 h-3" /> Keywords
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {clause.keywords.map((kw) => (
                                <span key={kw} className="text-xs px-2 py-0.5 rounded-full bg-dark-500 text-white/40 border border-white/8">{kw}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {editingClauseId === clause.id && !activePlaybook.isBuiltIn && (
                      <div className="px-4 pb-4 border-t border-white/5 pt-3">
                        <ClauseForm
                          initial={clause}
                          onSave={(data) => handleUpdateClause(clause.id, data)}
                          onCancel={() => setEditingClauseId(null)}
                          saving={saving}
                        />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Delete playbook confirm */}
      {deletingPlaybookId && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-700 border border-white/10 rounded-2xl p-6 w-full max-w-sm">
            <div className="flex items-start gap-3 mb-4">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-white">Delete playbook?</div>
                <div className="text-xs text-white/40 mt-1">This action cannot be undone.</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setDeletingPlaybookId(null)} className="flex-1 py-2 rounded-lg bg-dark-500 text-sm text-white/60 border border-white/10">Cancel</button>
              <button onClick={() => handleDeletePlaybook(deletingPlaybookId)} disabled={saving} className="flex-1 py-2 rounded-lg bg-red-500 hover:bg-red-600 disabled:opacity-40 text-sm text-white font-medium transition-colors">
                {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
