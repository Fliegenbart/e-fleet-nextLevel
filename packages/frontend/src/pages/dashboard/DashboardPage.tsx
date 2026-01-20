import { useQuery } from '@tanstack/react-query';
import { organizationApi } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Car, UserPlus, CheckCircle } from 'lucide-react';

export default function DashboardPage() {
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: organizationApi.getDashboard,
  });

  const stats = [
    {
      name: 'Aktive Fahrer',
      value: dashboardData?.totalUsers || 0,
      icon: Users,
      color: 'bg-blue-500',
    },
    {
      name: 'Fahrzeuge',
      value: dashboardData?.totalVehicles || 0,
      icon: Car,
      color: 'bg-emerald-500',
    },
    {
      name: 'Offene Einladungen',
      value: dashboardData?.pendingInvites || 0,
      icon: UserPlus,
      color: 'bg-amber-500',
    },
    {
      name: 'Onboardings (30 Tage)',
      value: dashboardData?.completedOnboardingsLast30Days || 0,
      icon: CheckCircle,
      color: 'bg-purple-500',
    },
  ];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Uebersicht Ihrer E-Fleet Plattform</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">
                {stat.name}
              </CardTitle>
              <div className={`p-2 rounded-lg ${stat.color}`}>
                <stat.icon className="w-4 h-4 text-white" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {isLoading ? '-' : stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mt-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Schnellaktionen</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="cursor-pointer hover:shadow-md transition-shadow">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="p-3 bg-emerald-100 rounded-lg">
                <UserPlus className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-medium">Neuen Fahrer einladen</h3>
                <p className="text-sm text-gray-500">
                  Magic Link an neuen Mitarbeiter senden
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-medium">Bulk Import</h3>
                <p className="text-sm text-gray-500">
                  Mehrere Fahrer per CSV importieren
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Car className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <h3 className="font-medium">Fahrzeuge verwalten</h3>
                <p className="text-sm text-gray-500">
                  Flottenfahrzeuge hinzufuegen und bearbeiten
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
