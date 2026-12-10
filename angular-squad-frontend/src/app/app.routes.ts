import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { Dashboard } from './pages/dashboard/dashboard';
import { DokterDashboard } from './pages/dokter-dashboard/dokter-dashboard';
import { DropdownCheckbox } from './pages/dropdown-checkbox/dropdown-checkbox';
import { Login } from './pages/login/login';
import { Settings } from './pages/settings/settings';
import { UserManagement } from './pages/user-management/user-management';
import { SignalRChat } from './pages/signalr-chat/signalr-chat';
import { SignalRNotifications } from './pages/signalr-notifications/signalr-notifications';

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', component: Dashboard, canActivate: [authGuard] },
  {
    path: 'data-barang',
    loadComponent: () => import('./pages/data-barang/data-barang').then((page) => page.DataBarang),
    canActivate: [authGuard],
  },
  {
    path: 'crud-features',
    loadComponent: () => import('./pages/data-barang/data-barang').then((page) => page.DataBarang),
    canActivate: [authGuard],
  },
  {
    path: 'barang',
    loadComponent: () => import('./pages/data-barang/data-barang').then((page) => page.DataBarang),
    canActivate: [authGuard],
  },
  {
    path: 'master-detail',
    pathMatch: 'full',
    component: DokterDashboard,
    canActivate: [authGuard],
  },
  { path: 'master-detail/:id', component: DokterDashboard, canActivate: [authGuard] },
  { path: 'dropdown-checkbox', component: DropdownCheckbox, canActivate: [authGuard] },
  { path: 'user-management', component: UserManagement, canActivate: [authGuard] },
  { path: 'users', component: UserManagement, canActivate: [authGuard] },
  { path: 'settings', component: Settings, canActivate: [authGuard] },
  { path: 'signalr/notifications', component: SignalRNotifications, canActivate: [authGuard] },
  { path: 'signalr/live-chat', component: SignalRChat, canActivate: [authGuard] },
  {
    path: 'transaksi-penjualan',
    loadComponent: () =>
      import('./pages/transaksi-penjualan/transaksi-penjualan').then(
        (page) => page.TransaksiPenjualanPage,
      ),
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: 'dashboard' },
];
