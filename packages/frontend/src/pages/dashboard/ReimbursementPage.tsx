import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Zap,
  Euro,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Download,
  Clock,
  TrendingUp,
  FileSpreadsheet,
} from 'lucide-react';

const chargingApi = {
  getStats: async () => {
    const res = await api.get('/charging/stats');
    return res.data.data;
  },
  getPending: async () => {
    const res = await api.get('/charging/pending');
    return res.data.data;
  },
  approve: async (eventIds: string[]) => {
    const res = await api.post('/charging/approve', { eventIds });
    return res.data.data;
  },
  reject: async (eventIds: string[]) => {
    const res = await api.post('/charging/reject', { eventIds });
    return res.data.data;
  },
  getExportPreview: async (month: number, year: number) => {
    const res = await api.get(`/charging/export/preview?month=${month}&year=${year}`);
    return res.data.data;
  },
  generateExport: async (month: number, year: number) => {
    const res = await api.post('/charging/export/generate', { month, year });
    return res.data.data;
  },
};

export default function ReimbursementPage() {
  const queryClient = useQueryClient();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const { data: stats } = useQuery({
    queryKey: ['charging-stats'],
    queryFn: chargingApi.getStats,
  });

  const { data: pending, isLoading: pendingLoading } = useQuery({
    queryKey: ['charging-pending'],
    queryFn: chargingApi.getPending,
  });

  const { data: exportPreview } = useQuery({
    queryKey: ['export-preview', selectedMonth, selectedYear],
    queryFn: () => chargingApi.getExportPreview(selectedMonth, selectedYear),
  });

  const approveMutation = useMutation({
    mutationFn: chargingApi.approve,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['charging-pending'] });
      queryClient.invalidateQueries({ queryKey: ['charging-stats'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: chargingApi.reject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['charging-pending'] });
    },
  });

  const exportMutation = useMutation({
    mutationFn: () => chargingApi.generateExport(selectedMonth, selectedYear),
    onSuccess: (data) => {
      if (data.csv) {
        // Download CSV
        const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `datev-export-${selectedYear}-${selectedMonth + 1}.csv`;
        link.click();
      }
      queryClient.invalidateQueries({ queryKey: ['export-preview'] });
      queryClient.invalidateQueries({ queryKey: ['charging-pending'] });
    },
  });

  const handleApproveAll = () => {
    if (pending?.withoutAnomalies) {
      const ids = pending.withoutAnomalies.map((e: any) => e.id);
      approveMutation.mutate(ids);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getAnomalyLabel = (flag: string) => {
    const labels: Record<string, string> = {
      HIGH_DAILY_CONSUMPTION: 'Hoher Tagesverbrauch',
      UNREALISTIC_CHARGING_SPEED: 'Unrealistische Ladegeschwindigkeit',
      FAST_CHARGE_AS_HOME: 'Schnelllader als Home erkannt',
    };
    return labels[flag] || flag;
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Home-Charging Erstattungen</h1>
        <p className="text-gray-500">Zero-Touch Erfassung und DATEV-Export</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Diesen Monat</CardTitle>
            <Zap className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.thisMonth?.homeChargingKwh?.toFixed(0) || 0} kWh</div>
            <p className="text-xs text-gray-500">{stats?.thisMonth?.homeChargingEvents || 0} Ladevorgaenge</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Erstattung (Monat)</CardTitle>
            <Euro className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.thisMonth?.homeChargingAmount?.toFixed(2) || '0.00'} EUR</div>
            <p className="text-xs text-gray-500">Home-Charging</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Zur Pruefung</CardTitle>
            <Clock className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{stats?.pendingApproval || 0}</div>
            <p className="text-xs text-gray-500">Offene Erstattungen</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Gesamt erstattet</CardTitle>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalReimbursedAllTime?.toFixed(2) || '0.00'} EUR</div>
            <p className="text-xs text-gray-500">Alle Zeiten</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Pending Approvals */}
        <div className="lg:col-span-2">
          {/* Anomalies */}
          {pending?.withAnomalies?.length > 0 && (
            <Card className="mb-6 border-amber-200">
              <CardHeader className="bg-amber-50">
                <CardTitle className="flex items-center gap-2 text-amber-800">
                  <AlertTriangle className="w-5 h-5" />
                  Anomalien pruefen ({pending.withAnomalies.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {pending.withAnomalies.map((event: any) => (
                    <div key={event.id} className="p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-medium">
                            {event.vehicle.user.firstName} {event.vehicle.user.lastName}
                          </div>
                          <div className="text-sm text-gray-500">
                            {event.vehicle.make} {event.vehicle.model} - {formatDate(event.startedAt)}
                          </div>
                          <div className="text-sm">
                            {event.energyKwh.toFixed(1)} kWh - {event.reimbursementAmountEur?.toFixed(2)} EUR
                          </div>
                          <div className="flex gap-1 mt-2">
                            {event.anomalyFlags?.split(',').map((flag: string) => (
                              <Badge key={flag} variant="warning" className="text-xs">
                                {getAnomalyLabel(flag)}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => approveMutation.mutate([event.id])}
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Freigeben
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => rejectMutation.mutate([event.id])}
                          >
                            <XCircle className="w-4 h-4 mr-1 text-red-500" />
                            Ablehnen
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Auto-approved */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Automatisch erkannt</CardTitle>
              {pending?.withoutAnomalies?.length > 0 && (
                <Button onClick={handleApproveAll} disabled={approveMutation.isPending}>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Alle freigeben ({pending.withoutAnomalies.length})
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {pendingLoading ? (
                <div className="text-center py-8 text-gray-500">Wird geladen...</div>
              ) : pending?.withoutAnomalies?.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <CheckCircle className="w-12 h-12 mx-auto mb-2 text-emerald-300" />
                  Keine offenen Erstattungen
                </div>
              ) : (
                <div className="divide-y max-h-96 overflow-y-auto">
                  {pending?.withoutAnomalies?.map((event: any) => (
                    <div key={event.id} className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center">
                          <Zap className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div>
                          <div className="text-sm font-medium">
                            {event.vehicle.user.firstName} {event.vehicle.user.lastName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {formatDate(event.startedAt)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium">{event.reimbursementAmountEur?.toFixed(2)} EUR</div>
                        <div className="text-xs text-gray-500">{event.energyKwh.toFixed(1)} kWh</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Export Panel */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5" />
                DATEV Export
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <select
                    className="flex-1 px-3 py-2 border rounded-md"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  >
                    {['Januar', 'Februar', 'Maerz', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'].map((m, i) => (
                      <option key={i} value={i}>{m}</option>
                    ))}
                  </select>
                  <select
                    className="w-24 px-3 py-2 border rounded-md"
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                  >
                    <option value={2024}>2024</option>
                    <option value={2025}>2025</option>
                    <option value={2026}>2026</option>
                  </select>
                </div>

                {exportPreview && (
                  <div className="p-4 bg-gray-50 rounded-lg space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Mitarbeiter</span>
                      <span className="font-medium">{exportPreview.employees?.length || 0}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Ladevorgaenge</span>
                      <span className="font-medium">{exportPreview.eventCount || 0}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Gesamt kWh</span>
                      <span className="font-medium">{exportPreview.totalKwh?.toFixed(1) || 0}</span>
                    </div>
                    <div className="flex justify-between text-sm border-t pt-2">
                      <span className="text-gray-500">Erstattungssumme</span>
                      <span className="font-bold text-emerald-600">{exportPreview.totalAmount?.toFixed(2) || '0.00'} EUR</span>
                    </div>
                  </div>
                )}

                <Button
                  className="w-full"
                  onClick={() => exportMutation.mutate()}
                  disabled={exportMutation.isPending || !exportPreview?.eventCount}
                >
                  <Download className="w-4 h-4 mr-2" />
                  {exportMutation.isPending ? 'Wird erstellt...' : 'DATEV Export'}
                </Button>

                <p className="text-xs text-gray-500 text-center">
                  Export enthält nur freigegebene Erstattungen
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
