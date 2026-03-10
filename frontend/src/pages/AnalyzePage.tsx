import { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle, AlertTriangle, FileText, BookOpen } from 'lucide-react';
import { AnalysisReport } from '../types';

interface LocationState {
  documentId: string;
  playbookId: string;
  fileName: string;
}

export default function AnalyzePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as LocationState | null;

  const [progress, setProgress] = useState(0);
  const [currentClause, setCurrentClause] = useState('Initializing…');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!state?.documentId || !state?.playbookId) {
      navigate('/');
      return;
    }

    // Start analysis via SSE
    const startAnalysis = async () => {
      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId: state.documentId, playbookId: state.playbookId }),
        });

        if (!response.ok) {
          const err = await response.json();
          setError(err.error || 'Analysis failed');
          return;
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (!reader) {
          setError('Stream not available');
          return;
        }

        let buffer = '';

        while (true) {
          const { done: streamDone, value } = await reader.read();
          if (streamDone) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event = JSON.parse(line.slice(6));

                if (event.type === 'progress') {
                  setProgress(event.progress);
                  if (event.currentClause) setCurrentClause(`Checking: ${event.currentClause}`);
                } else if (event.type === 'complete') {
                  setProgress(100);
                  setCurrentClause('Analysis complete!');
                  setDone(true);
                  // Navigate to results with report
                  setTimeout(() => {
                    navigate('/results', { state: { report: event.report } });
                  }, 1000);
                } else if (event.type === 'error') {
                  setError(event.error || 'Analysis failed');
                }
              } catch {
                // ignore parse errors
              }
            }
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Connection failed');
      }
    };

    startAnalysis();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  if (!state) return null;

  return (
    <div className="min-h-full flex items-center justify-center p-8">
      <div className="w-full max-w-lg">
        {/* Card */}
        <div className="rounded-2xl bg-dark-700 border border-white/8 p-8 space-y-6">
          {/* Header */}
          <div className="text-center">
            {error ? (
              <div className="w-14 h-14 rounded-full bg-red-400/15 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-7 h-7 text-red-400" />
              </div>
            ) : done ? (
              <div className="w-14 h-14 rounded-full bg-green-400/15 flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-7 h-7 text-green-400" />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-full bg-brand-500/15 flex items-center justify-center mx-auto mb-4">
                <Loader2 className="w-7 h-7 text-brand-400 animate-spin" />
              </div>
            )}

            <h1 className="text-xl font-semibold text-white">
              {error ? 'Analysis Failed' : done ? 'Analysis Complete' : 'Analysing Contract'}
            </h1>
            <p className="text-sm text-white/40 mt-1">
              {error ? error : done ? 'Redirecting to results…' : currentClause}
            </p>
          </div>

          {/* Progress bar */}
          {!error && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-white/40">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 bg-dark-500 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${done ? 'bg-green-400' : 'bg-brand-500 animate-pulse-bar'}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Document info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-dark-600 border border-white/5 px-4 py-3">
              <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
                <FileText className="w-3 h-3" /> Document
              </div>
              <div className="text-sm text-white font-medium truncate">{state.fileName}</div>
            </div>
            <div className="rounded-lg bg-dark-600 border border-white/5 px-4 py-3">
              <div className="flex items-center gap-2 text-white/40 text-xs mb-1">
                <BookOpen className="w-3 h-3" /> Playbook
              </div>
              <div className="text-sm text-white font-medium truncate">{state.playbookId.toUpperCase()}</div>
            </div>
          </div>

          {error && (
            <button
              onClick={() => navigate('/')}
              className="w-full py-2.5 rounded-lg bg-dark-500 hover:bg-dark-400 text-sm text-white/70 font-medium transition-colors border border-white/10"
            >
              Back to Home
            </button>
          )}
        </div>

        <p className="text-center text-xs text-white/20 mt-4">
          Analysis may take 1-3 minutes depending on document length
        </p>
      </div>
    </div>
  );
}
