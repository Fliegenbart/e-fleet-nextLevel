import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import api from '@/lib/api';
import { Zap, Leaf, TrendingDown, Sun, Moon, AlertCircle, Euro } from 'lucide-react';

interface ChargingRecommendation {
  recommendedStartHour: number;
  recommendedEndHour: number;
  estimatedSavingsPercent: number;
  reason: string;
  priceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  co2Savings: number;
}

interface PriceData {
  hour: number;
  price: number;
  isGreen: boolean;
}

export function SmartChargingPage() {
  const [recommendation, setRecommendation] = useState<ChargingRecommendation | null>(null);
  const [prices, setPrices] = useState<PriceData[]>([]);
  const [cheapestHours, setCheapestHours] = useState<number[]>([]);
  const [, setGreenHours] = useState<number[]>([]);
  const [savings, setSavings] = useState<any>(null);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentSoC, setCurrentSoC] = useState(30);
  const [targetSoC, setTargetSoC] = useState(80);
  const [departureHour, setDepartureHour] = useState<number | undefined>(undefined);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadRecommendation();
  }, [currentSoC, targetSoC, departureHour]);

  const loadData = async () => {
    try {
      const [pricesRes, savingsRes, scheduleRes] = await Promise.all([
        api.get('/smart-charging/prices'),
        api.get('/smart-charging/savings'),
        api.get('/smart-charging/schedule')
      ]);

      setPrices(pricesRes.data.data.prices);
      setCheapestHours(pricesRes.data.data.cheapestHours);
      setGreenHours(pricesRes.data.data.greenHours);
      setSavings(savingsRes.data.data);
      setSchedule(scheduleRes.data.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRecommendation = async () => {
    try {
      const params = new URLSearchParams({
        currentSoC: currentSoC.toString(),
        targetSoC: targetSoC.toString()
      });
      if (departureHour !== undefined) {
        params.append('departureHour', departureHour.toString());
      }

      const res = await api.get(`/smart-charging/recommendation?${params}`);
      setRecommendation(res.data.data);
    } catch (error) {
      console.error('Failed to load recommendation:', error);
    }
  };

  const formatHour = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;
  const currentHour = new Date().getHours();

  const getPriceLevelColor = (level: string) => {
    switch (level) {
      case 'LOW': return 'bg-green-100 text-green-800';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-800';
      case 'HIGH': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriceLevelLabel = (level: string) => {
    switch (level) {
      case 'LOW': return 'Guenstig';
      case 'MEDIUM': return 'Normal';
      case 'HIGH': return 'Teuer';
      default: return level;
    }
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
        <h1 className="text-2xl font-bold text-gray-900">Smart Charging</h1>
        <p className="text-gray-600 mt-1">Optimieren Sie Ihre Ladezeiten und sparen Sie Geld</p>
      </div>

      {/* Ladeempfehlung */}
      <Card className="border-emerald-200 bg-emerald-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-emerald-600" />
            Aktuelle Ladeempfehlung
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recommendation && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <p className="text-lg font-semibold text-gray-900">
                    Laden von {formatHour(recommendation.recommendedStartHour)} bis {formatHour(recommendation.recommendedEndHour)}
                  </p>
                  <p className="text-gray-600">{recommendation.reason}</p>
                </div>
                <Badge className={getPriceLevelColor(recommendation.priceLevel)}>
                  {getPriceLevelLabel(recommendation.priceLevel)}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2 text-sm">
                  <TrendingDown className="h-4 w-4 text-emerald-600" />
                  <span>~{recommendation.estimatedSavingsPercent.toFixed(0)}% Ersparnis</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Leaf className="h-4 w-4 text-green-600" />
                  <span>{recommendation.co2Savings} kg CO2 gespart</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Parameter Einstellung */}
      <Card>
        <CardHeader>
          <CardTitle>Ladeparameter anpassen</CardTitle>
          <CardDescription>Passen Sie die Parameter an Ihre Situation an</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-medium">Aktueller Ladestand</label>
              <span className="text-sm text-gray-600">{currentSoC}%</span>
            </div>
            <Slider
              value={[currentSoC]}
              onValueChange={(val) => setCurrentSoC(val[0])}
              min={0}
              max={100}
              step={5}
            />
          </div>

          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm font-medium">Zielladestand</label>
              <span className="text-sm text-gray-600">{targetSoC}%</span>
            </div>
            <Slider
              value={[targetSoC]}
              onValueChange={(val) => setTargetSoC(val[0])}
              min={0}
              max={100}
              step={5}
            />
          </div>

          <div>
            <label className="text-sm font-medium block mb-2">Abfahrtszeit (optional)</label>
            <div className="flex gap-2 flex-wrap">
              {[undefined, 6, 7, 8, 9, 10, 12, 14, 18].map((hour) => (
                <Button
                  key={hour ?? 'none'}
                  variant={departureHour === hour ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setDepartureHour(hour)}
                >
                  {hour === undefined ? 'Flexibel' : `${hour}:00`}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Strompreise 24h */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Euro className="h-5 w-5" />
            Strompreise naechste 24 Stunden
          </CardTitle>
          <CardDescription>Aktuelle Stunde: {formatHour(currentHour)}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-1 h-32">
            {prices.map((p) => {
              const maxPrice = Math.max(...prices.map(x => x.price));
              const height = (p.price / maxPrice) * 100;
              const isCheap = cheapestHours.includes(p.hour);
              const isGreen = p.isGreen;
              const isCurrent = p.hour === currentHour;

              return (
                <div
                  key={p.hour}
                  className="flex-1 flex flex-col items-center"
                  title={`${formatHour(p.hour)}: ${p.price.toFixed(2)} EUR/kWh`}
                >
                  <div
                    className={`w-full rounded-t transition-colors ${
                      isCurrent ? 'bg-blue-500' :
                      isCheap ? 'bg-emerald-500' :
                      isGreen ? 'bg-green-300' :
                      'bg-gray-300'
                    }`}
                    style={{ height: `${height}%` }}
                  />
                  <span className={`text-[10px] mt-1 ${isCurrent ? 'font-bold' : ''}`}>
                    {p.hour}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex gap-4 mt-4 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-emerald-500" />
              <span>Guenstigste Stunden</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-green-300" />
              <span>Solarstrom</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-blue-500" />
              <span>Aktuelle Stunde</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Einsparungen */}
      {savings && (
        <Card>
          <CardHeader>
            <CardTitle>Flotten-Einsparungen durch Smart Charging</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-2xl font-bold text-emerald-600">
                  {savings.potentialSavings.savingsEur.toFixed(2)} EUR
                </p>
                <p className="text-sm text-gray-600">Monatliche Ersparnis</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-2xl font-bold text-green-600">
                  {savings.potentialSavings.co2SavedKg.toFixed(1)} kg
                </p>
                <p className="text-sm text-gray-600">CO2 eingespart</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-2xl font-bold text-blue-600">
                  {savings.monthlyStats.totalKwh.toFixed(0)} kWh
                </p>
                <p className="text-sm text-gray-600">Geladen (30 Tage)</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <p className="text-2xl font-bold text-purple-600">
                  {savings.smartChargingAdoption}%
                </p>
                <p className="text-sm text-gray-600">Smart Charging Nutzung</p>
              </div>
            </div>

            {savings.tips && (
              <Alert className="mt-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <ul className="list-disc ml-4 mt-2 space-y-1">
                    {savings.tips.map((tip: string, i: number) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Wochenplan */}
      <Card>
        <CardHeader>
          <CardTitle>Optimale Ladezeiten diese Woche</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {schedule.slice(0, 5).map((day: any) => (
              <div key={day.date} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                <div className="w-24 font-medium">{day.dayName}</div>
                <div className="flex-1 flex gap-2 flex-wrap">
                  {day.recommendedWindows.map((w: any, i: number) => (
                    <Badge key={i} variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                      {w.reason === 'Nachttarif' ? <Moon className="h-3 w-3 mr-1" /> : <Sun className="h-3 w-3 mr-1" />}
                      {w.start} - {w.end}
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  {day.avoidWindows.map((w: any, i: number) => (
                    <Badge key={i} variant="outline" className="bg-red-50 text-red-700 border-red-200 text-xs">
                      Vermeiden: {w.start}-{w.end}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default SmartChargingPage;
