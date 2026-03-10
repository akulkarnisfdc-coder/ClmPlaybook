import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X, ChevronRight, AlertTriangle, CheckCircle, Loader2, Info } from 'lucide-react';
import { uploadDocument, fetchPlaybooks, checkHealth } from '../services/api';
import { Playbook, UploadResponse } from '../types';

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'text-red-400 bg-red-400/10 border-red-400/20',
  major: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
  minor: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
};

export default function HomePage() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [selectedPlaybook, setSelectedPlaybook] = useState<string>('');
  const [apiKeyOk, setApiKeyOk] = useState<boolean | null>(null);

  useEffect(() => {
    fetchPlaybooks().then(setPlaybooks).catch(() => {});
    checkHealth().then((h) => setApiKeyOk(h.hasApiKey)).catch(() => setApiKeyOk(false));
  }, []);

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted[0]) {
      setFile(accepted[0]);
      setUploadResult(null);
      setUploadError('');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/msword': ['.doc'],
      'text/plain': ['.txt'],
    },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
  });

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const result = await uploadDocument(file);
      setUploadResult(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setUploadError(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleAnalyze() {
    if (!uploadResult || !selectedPlaybook) return;
    navigate('/analyze', {
      state: { documentId: uploadResult.documentId, playbookId: selectedPlaybook, fileName: uploadResult.fileName },
    });
  }

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="min-h-full p-8">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-bold text-white mb-2">Contract Analysis</h1>
        <p className="text-white/50">Upload a contract and run it against your compliance playbook</p>
      </div>

      {/* API Key warning */}
      {apiKeyOk === false && (
        <div className="mb-6 flex items-start gap-3 px-4 py-3 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-300 text-sm">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>Anthropic API key not configured. Add <code className="font-mono bg-black/30 px-1 rounded">ANTHROPIC_API_KEY</code> to <code className="font-mono bg-black/30 px-1 rounded">backend/.env</code> to enable analysis.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl">
        {/* Left: Upload */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider">1. Upload Contract</h2>

          <div
            {...getRootProps()}
            className={`relative rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-all duration-200 ${
              isDragActive
                ? 'border-brand-400 bg-brand-500/10'
                : file
                ? 'border-white/20 bg-dark-700'
                : 'border-white/10 bg-dark-700/50 hover:border-white/30 hover:bg-dark-700'
            }`}
          >
            <input {...getInputProps()} />
            {file ? (
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-brand-500/20 flex items-center justify-center mx-auto">
                  <FileText className="w-6 h-6 text-brand-400" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white truncate">{file.name}</div>
                  <div className="text-xs text-white/40 mt-1">{formatBytes(file.size)}</div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); setFile(null); setUploadResult(null); }}
                  className="inline-flex items-center gap-1 text-xs text-white/40 hover:text-white/70 transition-colors"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center mx-auto">
                  <Upload className="w-6 h-6 text-white/30" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white/60">
                    {isDragActive ? 'Drop file here' : 'Drop contract here or click to browse'}
                  </div>
                  <div className="text-xs text-white/30 mt-1">PDF, DOCX, DOC, TXT — up to 50 MB</div>
                </div>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="flex items-start gap-2 text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              {uploadError}
            </div>
          )}

          {uploadResult ? (
            <div className="flex items-start gap-3 rounded-lg bg-green-400/10 border border-green-400/20 px-4 py-3">
              <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <div className="text-green-400 font-medium">Document ready</div>
                <div className="text-white/50 mt-1 text-xs space-y-0.5">
                  <div>{uploadResult.estimatedPages} pages · {uploadResult.totalChunks} text chunks</div>
                  <div className="text-white/30">{formatBytes(uploadResult.fileSizeBytes)}</div>
                </div>
              </div>
            </div>
          ) : (
            <button
              onClick={handleUpload}
              disabled={!file || uploading}
              className="w-full py-2.5 px-4 rounded-lg bg-dark-600 hover:bg-dark-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-white/80 transition-colors flex items-center justify-center gap-2 border border-white/10"
            >
              {uploading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Parsing document…</>
              ) : (
                <><Upload className="w-4 h-4" /> Upload & Parse</>
              )}
            </button>
          )}
        </div>

        {/* Right: Playbook selection */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider">2. Select Playbook</h2>

          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
            {playbooks.length === 0 ? (
              <div className="text-center py-10 text-white/30 text-sm">Loading playbooks…</div>
            ) : (
              playbooks.map((pb) => (
                <button
                  key={pb.id}
                  onClick={() => setSelectedPlaybook(pb.id)}
                  className={`w-full text-left rounded-xl p-4 border transition-all duration-150 ${
                    selectedPlaybook === pb.id
                      ? 'border-brand-500/50 bg-brand-500/10'
                      : 'border-white/8 bg-dark-700/60 hover:border-white/15 hover:bg-dark-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-white">{pb.name}</span>
                        {pb.isBuiltIn && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 border border-brand-500/20">Built-in</span>
                        )}
                      </div>
                      <p className="text-xs text-white/40 mt-1 line-clamp-2">{pb.description}</p>
                    </div>
                    <div className="text-xs text-white/30 flex-shrink-0">{pb.clauses.length} clauses</div>
                  </div>

                  {/* Severity preview */}
                  {selectedPlaybook === pb.id && (
                    <div className="mt-3 flex gap-2 flex-wrap">
                      {(['critical', 'major', 'minor'] as const).map((sev) => {
                        const count = pb.clauses.filter((c) => c.severity === sev).length;
                        if (!count) return null;
                        return (
                          <span key={sev} className={`text-xs px-2 py-0.5 rounded border ${SEVERITY_COLORS[sev]}`}>
                            {count} {sev}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-white/30">
            <Info className="w-3 h-3" />
            <span>Manage and create custom playbooks in the <a href="/playbooks" className="text-brand-400 hover:underline">Playbooks</a> section</span>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="mt-8 max-w-5xl">
        <button
          onClick={handleAnalyze}
          disabled={!uploadResult || !selectedPlaybook}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-30 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all duration-150 glow-brand"
        >
          Run Analysis
          <ChevronRight className="w-4 h-4" />
        </button>
        {(!uploadResult || !selectedPlaybook) && (
          <p className="text-xs text-white/30 mt-2">
            {!uploadResult ? 'Upload a contract first' : 'Select a playbook to continue'}
          </p>
        )}
      </div>
    </div>
  );
}
