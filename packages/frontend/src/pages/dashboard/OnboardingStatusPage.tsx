import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { onboardingApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  UserPlus,
  Mail,
  RotateCcw,
  Trash2,
  Copy,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
} from 'lucide-react';

const statusConfig = {
  PENDING: { label: 'Ausstehend', variant: 'warning' as const, icon: Clock },
  CLICKED: { label: 'Geoeffnet', variant: 'secondary' as const, icon: Mail },
  VEHICLE_CONNECTED: { label: 'Fahrzeug verbunden', variant: 'default' as const, icon: CheckCircle },
  COMPLETED: { label: 'Abgeschlossen', variant: 'success' as const, icon: CheckCircle },
  EXPIRED: { label: 'Abgelaufen', variant: 'destructive' as const, icon: AlertCircle },
};

export default function OnboardingStatusPage() {
  const queryClient = useQueryClient();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newInvite, setNewInvite] = useState({
    email: '',
    firstName: '',
    lastName: '',
    vehicleMake: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['onboarding-status'],
    queryFn: onboardingApi.getStatus,
  });

  const createMutation = useMutation({
    mutationFn: onboardingApi.createInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-status'] });
      setShowCreateForm(false);
      setNewInvite({ email: '', firstName: '', lastName: '', vehicleMake: '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: onboardingApi.deleteInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-status'] });
    },
  });

  const resendMutation = useMutation({
    mutationFn: onboardingApi.resendInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-status'] });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(newInvite);
  };

  const copyInviteLink = (token: string) => {
    const link = `${window.location.origin}/start/${token}`;
    navigator.clipboard.writeText(link);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Onboarding</h1>
          <p className="text-gray-500">Fahrer-Einladungen verwalten</p>
        </div>
        <Button onClick={() => setShowCreateForm(true)}>
          <UserPlus className="w-4 h-4 mr-2" />
          Neuer Fahrer
        </Button>
      </div>

      {/* Stats */}
      {data?.stats && (
        <div className="grid grid-cols-2 gap-4 mb-8 sm:grid-cols-5">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{data.stats.total}</div>
              <div className="text-xs text-gray-500">Gesamt</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-amber-600">{data.stats.pending}</div>
              <div className="text-xs text-gray-500">Ausstehend</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{data.stats.clicked}</div>
              <div className="text-xs text-gray-500">Geoeffnet</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-emerald-600">{data.stats.completed}</div>
              <div className="text-xs text-gray-500">Abgeschlossen</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{data.stats.expired}</div>
              <div className="text-xs text-gray-500">Abgelaufen</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Form Modal */}
      {showCreateForm && (
        <Card className="mb-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Neuen Fahrer einladen</CardTitle>
            <Button variant="ghost" size="icon" onClick={() => setShowCreateForm(false)}>
              <X className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Vorname</label>
                <Input
                  value={newInvite.firstName}
                  onChange={(e) => setNewInvite({ ...newInvite, firstName: e.target.value })}
                  placeholder="Max"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium">Nachname</label>
                <Input
                  value={newInvite.lastName}
                  onChange={(e) => setNewInvite({ ...newInvite, lastName: e.target.value })}
                  placeholder="Mustermann"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium">E-Mail</label>
                <Input
                  type="email"
                  value={newInvite.email}
                  onChange={(e) => setNewInvite({ ...newInvite, email: e.target.value })}
                  placeholder="max@firma.de"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium">Fahrzeugmarke (optional)</label>
                <Input
                  value={newInvite.vehicleMake}
                  onChange={(e) => setNewInvite({ ...newInvite, vehicleMake: e.target.value })}
                  placeholder="Tesla, VW, BMW..."
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                  Abbrechen
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Wird erstellt...' : 'Einladung senden'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Invites List */}
      <Card>
        <CardHeader>
          <CardTitle>Einladungen</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Wird geladen...</div>
          ) : data?.invites?.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              Noch keine Einladungen vorhanden
            </div>
          ) : (
            <div className="divide-y">
              {data?.invites?.map((invite: any) => {
                const status = statusConfig[invite.status as keyof typeof statusConfig];
                const StatusIcon = status.icon;

                return (
                  <div key={invite.id} className="py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-10 h-10 bg-gray-100 rounded-full">
                        <span className="text-sm font-medium text-gray-600">
                          {invite.firstName[0]}{invite.lastName[0]}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium">
                          {invite.firstName} {invite.lastName}
                        </div>
                        <div className="text-sm text-gray-500">{invite.email}</div>
                        {invite.vehicleMake && (
                          <div className="text-xs text-gray-400">{invite.vehicleMake}</div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge variant={status.variant}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {status.label}
                      </Badge>
                      <div className="flex gap-1">
                        {invite.status !== 'COMPLETED' && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => copyInviteLink(invite.token)}
                              title="Link kopieren"
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => resendMutation.mutate(invite.id)}
                              title="Erneut senden"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteMutation.mutate(invite.id)}
                              title="Loeschen"
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
