import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { AdminSession } from '../../shared/types';
import { api } from '../../lib/api';
import { Logo } from '../../components/Logo';
import { AdminLogin } from './AdminLogin';
import { AdminDashboard } from './AdminDashboard';

export default function AdminPage() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.admin
      .getSession()
      .then((next) => {
        if (active) setSession(next);
      })
      .catch(() => {
        if (active) {
          setSession({ authenticated: false, username: null });
          setNotice('We could not check your session. Please sign in again.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (session === null) {
    return (
      <div className="admin-gate">
        <div className="admin-gate-card">
          <Logo size="lg" />
          <Loader2 size={22} className="spin" aria-hidden="true" />
          <p>Opening the shop room…</p>
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    return <AdminLogin onSuccess={setSession} initialNotice={notice} />;
  }

  return (
    <AdminDashboard
      username={session.username ?? 'admin'}
      onLogout={() => setSession({ authenticated: false, username: null })}
    />
  );
}
