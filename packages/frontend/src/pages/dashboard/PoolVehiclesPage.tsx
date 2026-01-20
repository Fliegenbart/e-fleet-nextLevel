import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import api from '@/lib/api';
import { Car, Calendar, Clock, MapPin, X, Play, Square } from 'lucide-react';

interface PoolVehicle {
  id: string;
  vehicleId: string;
  name: string;
  location: string;
  isAvailable: boolean;
  minBookingHours: number;
  maxBookingHours: number;
  vehicle: {
    id: string;
    make: string;
    model: string;
    licensePlate: string;
  };
  nextBooking?: any;
  upcomingBookingsCount: number;
}

interface Booking {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  purpose?: string;
  poolVehicle: {
    name: string;
    vehicle: { make: string; model: string; licensePlate: string };
  };
  userName?: string;
  startMileage?: number;
  endMileage?: number;
  startSoC?: number;
  endSoC?: number;
}

export function PoolVehiclesPage() {
  const [vehicles, setVehicles] = useState<PoolVehicle[]>([]);
  const [myBookings, setMyBookings] = useState<{
    upcoming: Booking[];
    active: Booking[];
    past: Booking[];
  }>({ upcoming: [], active: [], past: [] });
  const [selectedVehicle, setSelectedVehicle] = useState<PoolVehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    startTime: '',
    endTime: '',
    purpose: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [vehiclesRes, bookingsRes] = await Promise.all([
        api.get('/pool-vehicles'),
        api.get('/pool-vehicles/bookings/my')
      ]);

      setVehicles(vehiclesRes.data.data);
      setMyBookings(bookingsRes.data.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBooking = async () => {
    if (!selectedVehicle) return;

    try {
      await api.post(`/pool-vehicles/${selectedVehicle.id}/book`, {
        startTime: new Date(bookingForm.startTime).toISOString(),
        endTime: new Date(bookingForm.endTime).toISOString(),
        purpose: bookingForm.purpose
      });

      setBookingDialogOpen(false);
      setBookingForm({ startTime: '', endTime: '', purpose: '' });
      loadData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Buchung fehlgeschlagen');
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!confirm('Buchung wirklich stornieren?')) return;

    try {
      await api.patch(`/pool-vehicles/bookings/${bookingId}/cancel`);
      loadData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Stornierung fehlgeschlagen');
    }
  };

  const handleStartBooking = async (bookingId: string) => {
    const startMileage = prompt('Aktueller Kilometerstand:');
    const startSoC = prompt('Aktueller Ladestand (%):');

    try {
      await api.patch(`/pool-vehicles/bookings/${bookingId}/start`, {
        startMileage: startMileage ? parseInt(startMileage) : undefined,
        startSoC: startSoC ? parseInt(startSoC) : undefined
      });
      loadData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Start fehlgeschlagen');
    }
  };

  const handleEndBooking = async (bookingId: string) => {
    const endMileage = prompt('Aktueller Kilometerstand:');
    const endSoC = prompt('Aktueller Ladestand (%):');

    try {
      await api.patch(`/pool-vehicles/bookings/${bookingId}/end`, {
        endMileage: endMileage ? parseInt(endMileage) : undefined,
        endSoC: endSoC ? parseInt(endSoC) : undefined
      });
      loadData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Beenden fehlgeschlagen');
    }
  };

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; className: string }> = {
      PENDING: { label: 'Ausstehend', className: 'bg-yellow-100 text-yellow-800' },
      CONFIRMED: { label: 'Bestaetigt', className: 'bg-blue-100 text-blue-800' },
      ACTIVE: { label: 'Aktiv', className: 'bg-green-100 text-green-800' },
      COMPLETED: { label: 'Abgeschlossen', className: 'bg-gray-100 text-gray-800' },
      CANCELLED: { label: 'Storniert', className: 'bg-red-100 text-red-800' }
    };
    const config = statusConfig[status] || { label: status, className: 'bg-gray-100 text-gray-800' };
    return <Badge className={config.className}>{config.label}</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pool-Fahrzeuge</h1>
        <p className="text-gray-600 mt-1">Buchen Sie Fahrzeuge aus dem Firmenpool</p>
      </div>

      <Tabs defaultValue="vehicles" className="space-y-4">
        <TabsList>
          <TabsTrigger value="vehicles">Verfuegbare Fahrzeuge</TabsTrigger>
          <TabsTrigger value="bookings">
            Meine Buchungen
            {myBookings.active.length > 0 && (
              <Badge className="ml-2 bg-green-500">{myBookings.active.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Fahrzeuge Tab */}
        <TabsContent value="vehicles">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {vehicles.map((vehicle) => (
              <Card
                key={vehicle.id}
                className={`transition-shadow hover:shadow-lg ${
                  !vehicle.isAvailable ? 'opacity-60' : ''
                }`}
              >
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{vehicle.name}</CardTitle>
                      <CardDescription>
                        {vehicle.vehicle.make} {vehicle.vehicle.model}
                      </CardDescription>
                    </div>
                    {vehicle.isAvailable ? (
                      <Badge className="bg-green-100 text-green-800">Verfuegbar</Badge>
                    ) : (
                      <Badge className="bg-red-100 text-red-800">Nicht verfuegbar</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Car className="h-4 w-4" />
                      <span>{vehicle.vehicle.licensePlate}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <MapPin className="h-4 w-4" />
                      <span>{vehicle.location}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Clock className="h-4 w-4" />
                      <span>{vehicle.minBookingHours}-{vehicle.maxBookingHours} Stunden</span>
                    </div>

                    {vehicle.nextBooking && (
                      <div className="mt-3 p-2 bg-yellow-50 rounded text-sm">
                        <p className="text-yellow-800">
                          Naechste Buchung: {formatDateTime(vehicle.nextBooking.startTime)}
                        </p>
                      </div>
                    )}

                    <Dialog open={bookingDialogOpen && selectedVehicle?.id === vehicle.id} onOpenChange={(open) => {
                      setBookingDialogOpen(open);
                      if (open) setSelectedVehicle(vehicle);
                    }}>
                      <DialogTrigger asChild>
                        <Button
                          className="w-full mt-2"
                          disabled={!vehicle.isAvailable}
                          onClick={() => setSelectedVehicle(vehicle)}
                        >
                          <Calendar className="h-4 w-4 mr-2" />
                          Buchen
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>{vehicle.name} buchen</DialogTitle>
                          <DialogDescription>
                            {vehicle.vehicle.make} {vehicle.vehicle.model} - {vehicle.vehicle.licensePlate}
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 mt-4">
                          <div>
                            <Label>Startzeit</Label>
                            <Input
                              type="datetime-local"
                              value={bookingForm.startTime}
                              onChange={(e) => setBookingForm({ ...bookingForm, startTime: e.target.value })}
                            />
                          </div>
                          <div>
                            <Label>Endzeit</Label>
                            <Input
                              type="datetime-local"
                              value={bookingForm.endTime}
                              onChange={(e) => setBookingForm({ ...bookingForm, endTime: e.target.value })}
                            />
                          </div>
                          <div>
                            <Label>Zweck (optional)</Label>
                            <Input
                              placeholder="z.B. Kundenbesuch"
                              value={bookingForm.purpose}
                              onChange={(e) => setBookingForm({ ...bookingForm, purpose: e.target.value })}
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              className="flex-1"
                              onClick={() => setBookingDialogOpen(false)}
                            >
                              Abbrechen
                            </Button>
                            <Button
                              className="flex-1"
                              onClick={handleBooking}
                              disabled={!bookingForm.startTime || !bookingForm.endTime}
                            >
                              Buchen
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            ))}

            {vehicles.length === 0 && (
              <Card className="col-span-full">
                <CardContent className="py-12 text-center">
                  <Car className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-600">Keine Pool-Fahrzeuge verfuegbar</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Buchungen Tab */}
        <TabsContent value="bookings" className="space-y-4">
          {/* Aktive Buchungen */}
          {myBookings.active.length > 0 && (
            <Card className="border-green-200 bg-green-50">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Play className="h-5 w-5 text-green-600" />
                  Aktive Buchung
                </CardTitle>
              </CardHeader>
              <CardContent>
                {myBookings.active.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{booking.poolVehicle.name}</p>
                      <p className="text-sm text-gray-600">
                        {booking.poolVehicle.vehicle.make} {booking.poolVehicle.vehicle.model}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        {formatDateTime(booking.startTime)} - {formatDateTime(booking.endTime)}
                      </p>
                    </div>
                    <Button onClick={() => handleEndBooking(booking.id)}>
                      <Square className="h-4 w-4 mr-2" />
                      Beenden
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Kommende Buchungen */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Kommende Buchungen</CardTitle>
            </CardHeader>
            <CardContent>
              {myBookings.upcoming.length > 0 ? (
                <div className="space-y-3">
                  {myBookings.upcoming.map((booking) => (
                    <div
                      key={booking.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                          <Car className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium">{booking.poolVehicle.name}</p>
                          <p className="text-sm text-gray-500">
                            {formatDateTime(booking.startTime)} - {formatDateTime(booking.endTime)}
                          </p>
                          {booking.purpose && (
                            <p className="text-xs text-gray-400">{booking.purpose}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(booking.status)}
                        {booking.status === 'CONFIRMED' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStartBooking(booking.id)}
                            >
                              <Play className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600"
                              onClick={() => handleCancelBooking(booking.id)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-gray-500 py-8">
                  Keine kommenden Buchungen
                </p>
              )}
            </CardContent>
          </Card>

          {/* Vergangene Buchungen */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Vergangene Buchungen</CardTitle>
            </CardHeader>
            <CardContent>
              {myBookings.past.length > 0 ? (
                <div className="space-y-2">
                  {myBookings.past.slice(0, 5).map((booking) => (
                    <div
                      key={booking.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{booking.poolVehicle.name}</p>
                        <p className="text-sm text-gray-500">
                          {formatDateTime(booking.startTime)}
                        </p>
                      </div>
                      <div className="text-right">
                        {getStatusBadge(booking.status)}
                        {booking.startMileage && booking.endMileage && (
                          <p className="text-xs text-gray-500 mt-1">
                            {booking.endMileage - booking.startMileage} km gefahren
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-gray-500 py-8">
                  Keine vergangenen Buchungen
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default PoolVehiclesPage;
