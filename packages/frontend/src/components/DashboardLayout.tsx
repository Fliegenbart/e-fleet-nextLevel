import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Car,
  Settings,
  LogOut,
  Zap,
  Euro,
  Leaf,
  BatteryCharging,
  Trophy,
  CarFront,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Smart Charging', href: '/dashboard/smart-charging', icon: BatteryCharging },
  { name: 'Pool-Fahrzeuge', href: '/dashboard/pool-vehicles', icon: CarFront },
  { name: 'Gamification', href: '/dashboard/gamification', icon: Trophy },
  { name: 'Erstattungen', href: '/dashboard/reimbursement', icon: Euro },
  { name: 'THG-Quote', href: '/dashboard/thg', icon: Leaf },
  { name: 'Onboarding', href: '/dashboard/onboarding', icon: UserPlus },
  { name: 'Fahrer', href: '/dashboard/drivers', icon: Users },
  { name: 'Fahrzeuge', href: '/dashboard/vehicles', icon: Car },
  { name: 'Einstellungen', href: '/dashboard/settings', icon: Settings },
];

export default function DashboardLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200">
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center gap-2 px-6 py-4 border-b">
            <div className="flex items-center justify-center w-8 h-8 bg-emerald-500 rounded-lg">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-semibold">E-Fleet</span>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                end={item.href === '/dashboard'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors',
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  )
                }
              >
                <item.icon className="w-5 h-5" />
                {item.name}
              </NavLink>
            ))}
          </nav>

          {/* User Info */}
          <div className="p-4 border-t">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center justify-center w-10 h-10 bg-emerald-100 rounded-full">
                <span className="text-sm font-medium text-emerald-700">
                  {user?.firstName?.[0]}
                  {user?.lastName?.[0]}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start gap-2"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4" />
              Abmelden
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="pl-64">
        <div className="p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
