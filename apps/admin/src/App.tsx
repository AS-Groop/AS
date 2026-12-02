import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Toaster } from '@as/ui';
import { api, queryClient } from './api.ts';
import { Layout } from './Layout.tsx';
import { Login } from './pages/Login.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Businesses } from './pages/Businesses.tsx';
import { Users } from './pages/Users.tsx';
import { Appointments } from './pages/Appointments.tsx';
import { Reviews } from './pages/Reviews.tsx';
import { Audit } from './pages/Audit.tsx';

export function App() {
  const [authed, setAuthed] = useState(() => !!api.getToken());

  useEffect(() => {
    // Sessiya tugasa yoki token bekor qilinsa — kirish sahifasiga qaytadi
    api.setOnUnauthorized(() => { queryClient.clear(); setAuthed(false); });
  }, []);

  async function logout() {
    await api.post('/admin/logout').catch(() => {});
    api.setToken(null); queryClient.clear(); setAuthed(false);
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      {!authed ? <Login onDone={() => setAuthed(true)} /> : (
        <BrowserRouter>
          <Routes>
            <Route element={<Layout onLogout={logout} />}>
              <Route index element={<Dashboard />} />
              <Route path="businesses" element={<Businesses />} />
              <Route path="users" element={<Users />} />
              <Route path="appointments" element={<Appointments />} />
              <Route path="reviews" element={<Reviews />} />
              <Route path="audit" element={<Audit />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      )}
    </QueryClientProvider>
  );
}
