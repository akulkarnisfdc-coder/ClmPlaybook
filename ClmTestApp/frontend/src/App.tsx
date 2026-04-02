import { useEffect, useState } from 'react';

function App() {
  const [health, setHealth] = useState<string>('Checking...');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setHealth(data.status === 'ok' ? 'Connected' : 'Error'))
      .catch(() => setHealth('Unreachable'));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-md p-10 text-center max-w-md w-full">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">ClmTestApp</h1>
        <p className="text-gray-500 mb-6">Minimal React + Node.js starter</p>
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-full text-sm">
          <span
            className={`w-2 h-2 rounded-full ${health === 'Connected' ? 'bg-green-500' : 'bg-red-400'}`}
          />
          <span className="text-gray-700">API: {health}</span>
        </div>
      </div>
    </div>
  );
}

export default App;
