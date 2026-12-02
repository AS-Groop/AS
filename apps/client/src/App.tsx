import { useEffect, useRef } from 'react';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { Notification } from '@as/shared';
import { toast, Toaster, useEvents } from '@as/ui';
import { api, queryClient } from './api.ts';
import { AuthProvider, useAuth } from './auth.tsx';
import { Shell } from './components/Layout.tsx';
import { Home } from './pages/Home.tsx';
import { BusinessPage } from './pages/Business.tsx';
import { StaffPage } from './pages/Staff.tsx';
import { BookPage } from './pages/Book.tsx';
import { AppointmentDetailPage, AppointmentsPage } from './pages/Appointments.tsx';
import { NotificationsPage } from './pages/Notifications.tsx';
import { FavoritesPage } from './pages/Favorites.tsx';
import { ProfilePage } from './pages/Profile.tsx';

export interface NotificationsData { items: Notification[]; unread: number }
export const useNotifications = (enabled: boolean) =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api.get<NotificationsData>('/notifications'), enabled, refetchInterval: 60_000 });

/** Shaxsiy hodisalar: yozuv va bildirishnomalarni yangilaydi, yangi xabarni toast qilib ko'rsatadi */
function UserEvents() {
  const { user } = useAuth();
  useEvents(api, [], () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
    queryClient.invalidateQueries({ queryKey: ['appointment'] });
  }, !!user);
  const { data } = useNotifications(!!user);
  const lastId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!data) return;
    const top = data.items[0];
    if (lastId.current !== undefined && top && top.id !== lastId.current && !top.readAt) toast(top.title);
    lastId.current = top?.id ?? null;
  }, [data]);
  useEffect(() => { if (!user) lastId.current = undefined; }, [user]);
  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <UserEvents />
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="b/:id" element={<BusinessPage />} />
              <Route path="s/:id" element={<StaffPage />} />
              <Route path="s/:id/book" element={<BookPage />} />
              <Route path="appointments" element={<AppointmentsPage />} />
              <Route path="appointments/:id" element={<AppointmentDetailPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="favorites" element={<FavoritesPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          <Toaster />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
