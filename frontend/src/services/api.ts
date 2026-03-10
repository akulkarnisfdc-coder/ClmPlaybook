import axios from 'axios';
import { Playbook, PlaybookClause, UploadResponse } from '../types';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

// Upload
export async function uploadDocument(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post<UploadResponse>('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000, // 2 min for large files
  });
  return data;
}

// Playbooks
export async function fetchPlaybooks(): Promise<Playbook[]> {
  const { data } = await api.get<Playbook[]>('/playbooks');
  return data;
}

export async function fetchPlaybook(id: string): Promise<Playbook> {
  const { data } = await api.get<Playbook>(`/playbooks/${id}`);
  return data;
}

export async function createPlaybook(payload: Partial<Playbook>): Promise<Playbook> {
  const { data } = await api.post<Playbook>('/playbooks', payload);
  return data;
}

export async function updatePlaybook(id: string, payload: Partial<Playbook>): Promise<Playbook> {
  const { data } = await api.put<Playbook>(`/playbooks/${id}`, payload);
  return data;
}

export async function deletePlaybook(id: string): Promise<void> {
  await api.delete(`/playbooks/${id}`);
}

export async function clonePlaybook(id: string): Promise<Playbook> {
  const { data } = await api.post<Playbook>(`/playbooks/${id}/clone`);
  return data;
}

export async function addClause(playbookId: string, clause: Partial<PlaybookClause>): Promise<Playbook> {
  const { data } = await api.post<Playbook>(`/playbooks/${playbookId}/clauses`, clause);
  return data;
}

export async function updateClause(playbookId: string, clauseId: string, clause: Partial<PlaybookClause>): Promise<Playbook> {
  const { data } = await api.put<Playbook>(`/playbooks/${playbookId}/clauses/${clauseId}`, clause);
  return data;
}

export async function deleteClause(playbookId: string, clauseId: string): Promise<Playbook> {
  const { data } = await api.delete<Playbook>(`/playbooks/${playbookId}/clauses/${clauseId}`);
  return data;
}

export async function checkHealth(): Promise<{ status: string; hasApiKey: boolean }> {
  const { data } = await api.get('/health');
  return data;
}
