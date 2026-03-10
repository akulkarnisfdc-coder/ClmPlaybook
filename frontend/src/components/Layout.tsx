import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { FileText, BookOpen, BarChart3, Home, Shield } from 'lucide-react';

const navItems = [
  { to: '/', label: 'Home', icon: Home, exact: true },
  { to: '/playbooks', label: 'Playbooks', icon: BookOpen },
  { to: '/results', label: 'Results', icon: BarChart3 },
];

export default function Layout() {
  const location = useLocation();

  return (
    <div className="flex h-screen bg-dark-800 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 flex-shrink-0 bg-dark-900 border-r border-white/5 flex flex-col">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center glow-brand">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">ContractIQ</div>
              <div className="text-xs text-white/40">AI Playbook Analyser</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-500/15 text-brand-400 border border-brand-500/20'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/5'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-white/5">
          <div className="text-xs text-white/20 text-center">
            Powered by Claude AI
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
