import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Leaf,
  Euro,
  Car,
  CheckCircle,
  Clock,
  Send,
  TrendingUp,
  FileCheck,
} from 'lucide-react';

const thgApi = {
  getOverview: async () => {
    const res = await api.get('/thg/overview');
    return res.data.data;
  },
  getStats: async () => {
    const res = await api.get('/thg/stats');
    return res.data.data;
  },
  submitAll: async () => {
    const res = await api.post('/thg/submit-all');
    return res.data.data;
  },
  submit: async (vehicleIds: string[]) => {
    const res = await api.post('/thg/submit', { vehicleIds });
    return res.data.data;
  },
};

const statusConfig = {
  ELIGIBLE: { label: 'Berechtigt', color: 'bg-blue-100 text-blue-800', icon: Car },
  PENDING: { label: 'Ausstehend', color: 'bg-gray-100 text-gray-800', icon: Clock },
  SUBMITTED: { label: 'Eingereicht', color: 'bg-amber-100 text-amber-800', icon: Send },
  APPROVED: { label: 'Genehmigt', color: 'bg-emerald-100 text-emerald-800', icon: CheckCircle },
  PAID: { label: 'Ausgezahlt', color: 'bg-green-100 text-green-800', icon: Euro },
  REJECTED: { label: 'Abgelehnt', color: 'bg-red-100 text-red-800', icon: Clock },
};

export default function THGQuotePage() {
  const queryClient = useQueryClient();
  const [selectedVehicles, setSelectedVehicles] = useState<string[]>([]);

  const { data: overview, isLoading } = useQuery({
    queryKey: ['thg-overview'],
    queryFn: thgApi.getOverview,
  });

  const { data: stats } = useQuery({
    queryKey: ['thg-stats'],
    queryFn: thgApi.getStats,
  });

  const submitAllMutation = useMutation({
    mutationFn: thgApi.submitAll,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thg-overview'] });
      queryClient.invalidateQueries({ queryKey: ['thg-stats'] });
    },
  });

  const submitMutation = useMutation({
    mutationFn: thgApi.submit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['thg-overview'] });
      queryClient.invalidateQueries({ queryKey: ['thg-stats'] });
      setSelectedVehicles([]);
    },
  });

  const eligibleVehicles = overview?.vehicles?.filter((v: any) => v.thgStatus === 'ELIGIBLE') || [];

  const toggleVehicle = (id: string) => {
    setSelectedVehicles(prev =>
      prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]
    );
  };

  const selectAllEligible = () => {
    setSelectedVehicles(eligibleVehicles.map((v: any) => v.id));
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">THG-Quote Buendelung</h1>
        <p className="text-gray-500">Praemien fuer E-Fahrzeuge automatisch beantragen</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-100">
              Geschaetzte Praemie {stats?.year}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {((stats?.totalVehicles || 0) * (stats?.estimatedPremium || 0)).toFixed(0)} EUR
            </div>
            <p className="text-sm text-emerald-100">
              {stats?.totalVehicles || 0} Fahrzeuge x {stats?.estimatedPremium || 0} EUR
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Berechtigt</CardTitle>
            <Car className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats?.eligible || 0}</div>
            <p className="text-xs text-gray-500">Noch nicht eingereicht</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Eingereicht</CardTitle>
            <FileCheck className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {(stats?.submitted || 0) + (stats?.approved || 0)}
            </div>
            <p className="text-xs text-gray-500">In Bearbeitung</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Ausgezahlt</CardTitle>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              {stats?.totalPaidAllTime?.toFixed(0) || 0} EUR
            </div>
            <p className="text-xs text-gray-500">{stats?.paid || 0} Fahrzeuge</p>
          </CardContent>
        </Card>
      </div>

      {/* Info Box */}
      <Card className="mb-8 border-emerald-200 bg-emerald-50">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-emerald-500 rounded-lg">
              <Leaf className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-emerald-800">Was ist die THG-Quote?</h3>
              <p className="text-sm text-emerald-700 mt-1">
                Die Treibhausgasminderungsquote (THG-Quote) ermoeglicht es E-Fahrzeug-Besitzern,
                jaehrlich eine Praemie zu erhalten. Wir buendeln die Antraege Ihrer Flotte und
                kuemmern uns um die Abwicklung - Sie erhalten die Praemie automatisch ausgezahlt.
              </p>
              <p className="text-sm font-medium text-emerald-800 mt-2">
                Geschaetzte Praemie {stats?.year}: {stats?.estimatedPremium || 0} EUR pro Fahrzeug
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Vehicle List */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Fahrzeuge</CardTitle>
              {eligibleVehicles.length > 0 && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={selectAllEligible}>
                    Alle auswaehlen ({eligibleVehicles.length})
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => submitAllMutation.mutate()}
                    disabled={submitAllMutation.isPending}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Alle einreichen
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8 text-gray-500">Wird geladen...</div>
              ) : overview?.vehicles?.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Keine Fahrzeuge vorhanden
                </div>
              ) : (
                <div className="divide-y">
                  {overview?.vehicles?.map((vehicle: any) => {
                    const status = statusConfig[vehicle.thgStatus as keyof typeof statusConfig];
                    const StatusIcon = status.icon;
                    const isEligible = vehicle.thgStatus === 'ELIGIBLE';
                    const isSelected = selectedVehicles.includes(vehicle.id);

                    return (
                      <div
                        key={vehicle.id}
                        className={`py-4 flex items-center justify-between ${isEligible ? 'cursor-pointer hover:bg-gray-50' : ''}`}
                        onClick={() => isEligible && toggleVehicle(vehicle.id)}
                      >
                        <div className="flex items-center gap-4">
                          {isEligible && (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleVehicle(vehicle.id)}
                              className="w-4 h-4 rounded border-gray-300"
                            />
                          )}
                          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                            <Car className="w-5 h-5 text-gray-600" />
                          </div>
                          <div>
                            <div className="font-medium">
                              {vehicle.make} {vehicle.model}
                            </div>
                            <div className="text-sm text-gray-500">
                              {vehicle.user.firstName} {vehicle.user.lastName}
                              {vehicle.licensePlate && ` - ${vehicle.licensePlate}`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="font-medium">
                              {vehicle.actualAmount || vehicle.estimatedAmount} EUR
                            </div>
                            <div className="text-xs text-gray-500">
                              {vehicle.actualAmount ? 'Ausgezahlt' : 'Geschaetzt'}
                            </div>
                          </div>
                          <Badge className={status.color}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {status.label}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Action Panel */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Einreichen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-500">Ausgewaehlte Fahrzeuge</span>
                  <span className="font-medium">{selectedVehicles.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Geschaetzte Praemie</span>
                  <span className="font-bold text-emerald-600">
                    {(selectedVehicles.length * (stats?.estimatedPremium || 0)).toFixed(0)} EUR
                  </span>
                </div>
              </div>

              <Button
                className="w-full"
                disabled={selectedVehicles.length === 0 || submitMutation.isPending}
                onClick={() => submitMutation.mutate(selectedVehicles)}
              >
                <Send className="w-4 h-4 mr-2" />
                {submitMutation.isPending
                  ? 'Wird eingereicht...'
                  : `${selectedVehicles.length} Fahrzeug(e) einreichen`}
              </Button>

              <p className="text-xs text-gray-500 text-center">
                Nach dem Einreichen kuemmern wir uns um die Abwicklung.
                Die Auszahlung erfolgt in der Regel innerhalb von 4-8 Wochen.
              </p>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-sm">So funktioniert's</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex gap-3">
                  <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium">1</div>
                  <div>
                    <div className="font-medium">Fahrzeuge auswaehlen</div>
                    <div className="text-gray-500">Waehlen Sie die E-Fahrzeuge aus</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-6 h-6 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 font-medium">2</div>
                  <div>
                    <div className="font-medium">Antrag einreichen</div>
                    <div className="text-gray-500">Wir reichen gebuendelt ein</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-medium">3</div>
                  <div>
                    <div className="font-medium">Praemie erhalten</div>
                    <div className="text-gray-500">Automatische Auszahlung</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
