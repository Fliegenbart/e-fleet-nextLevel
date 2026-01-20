import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { onboardingApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Zap,
  Car,
  MapPin,
  Bolt,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';

const VEHICLE_MAKES = [
  { id: 'TESLA', name: 'Tesla', icon: '🚗' },
  { id: 'VW', name: 'Volkswagen', icon: '🚙' },
  { id: 'BMW', name: 'BMW', icon: '🚘' },
  { id: 'MERCEDES', name: 'Mercedes', icon: '🚗' },
  { id: 'AUDI', name: 'Audi', icon: '🚗' },
  { id: 'PORSCHE', name: 'Porsche', icon: '🏎️' },
  { id: 'HYUNDAI', name: 'Hyundai', icon: '🚗' },
  { id: 'KIA', name: 'Kia', icon: '🚗' },
];

const STEPS = [
  { id: 'welcome', title: 'Willkommen', icon: Zap },
  { id: 'vehicle', title: 'Fahrzeug', icon: Car },
  { id: 'address', title: 'Adresse', icon: MapPin },
  { id: 'tariff', title: 'Stromtarif', icon: Bolt },
  { id: 'complete', title: 'Fertig', icon: CheckCircle },
];

export default function OnboardingWizard() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
    vehicleMake: '',
    vehicleModel: '',
    licensePlate: '',
    homeAddress: '',
    homeLatitude: 48.1351,
    homeLongitude: 11.582,
    electricityTariff: 0.32,
  });
  const [error, setError] = useState('');

  const { data: inviteData, isLoading, isError } = useQuery({
    queryKey: ['onboarding-invite', token],
    queryFn: () => onboardingApi.getInvite(token!),
    enabled: !!token,
    retry: false,
  });

  useEffect(() => {
    if (inviteData?.vehicleMake) {
      setFormData((prev) => ({ ...prev, vehicleMake: inviteData.vehicleMake }));
    }
  }, [inviteData]);

  const completeMutation = useMutation({
    mutationFn: () =>
      onboardingApi.complete({
        token: token!,
        password: formData.password,
        homeAddress: formData.homeAddress,
        homeLatitude: formData.homeLatitude,
        homeLongitude: formData.homeLongitude,
        electricityTariff: formData.electricityTariff,
        vehicleMake: formData.vehicleMake,
        vehicleModel: formData.vehicleModel,
        licensePlate: formData.licensePlate,
      }),
    onSuccess: (data) => {
      login(data.token, data.user);
      setCurrentStep(4);
    },
    onError: (err: any) => {
      setError(err.response?.data?.error?.message || 'Ein Fehler ist aufgetreten');
    },
  });

  const validateStep = () => {
    setError('');
    switch (currentStep) {
      case 0: // Welcome - just need password
        if (formData.password.length < 6) {
          setError('Passwort muss mindestens 6 Zeichen lang sein');
          return false;
        }
        if (formData.password !== formData.confirmPassword) {
          setError('Passwoerter stimmen nicht ueberein');
          return false;
        }
        return true;
      case 1: // Vehicle
        if (!formData.vehicleMake) {
          setError('Bitte waehlen Sie eine Fahrzeugmarke');
          return false;
        }
        if (!formData.vehicleModel) {
          setError('Bitte geben Sie das Fahrzeugmodell ein');
          return false;
        }
        return true;
      case 2: // Address
        if (!formData.homeAddress) {
          setError('Bitte geben Sie Ihre Heimadresse ein');
          return false;
        }
        return true;
      case 3: // Tariff
        if (formData.electricityTariff <= 0) {
          setError('Bitte geben Sie einen gueltigen Stromtarif ein');
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (!validateStep()) return;

    if (currentStep === 3) {
      completeMutation.mutate();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => prev - 1);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-gray-900 to-emerald-900">
        <div className="text-white text-lg">Wird geladen...</div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-gray-900 to-emerald-900 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Ungueltiger Link</h2>
            <p className="text-gray-500">
              Dieser Einladungslink ist ungueltig oder abgelaufen. Bitte kontaktieren Sie Ihre HR-Abteilung fuer einen neuen Link.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-emerald-900">
      {/* Progress Bar */}
      <div className="h-1 bg-gray-700">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%` }}
        />
      </div>

      {/* Header */}
      <header className="p-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 bg-emerald-500 rounded-lg">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="text-white font-semibold">
            {inviteData?.organization?.name || 'E-Fleet'}
          </span>
        </div>
        <div className="text-sm text-gray-400">
          Schritt {currentStep + 1} von {STEPS.length}
        </div>
      </header>

      {/* Content */}
      <main className="max-w-lg mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200">
            {error}
          </div>
        )}

        {/* Step 0: Welcome */}
        {currentStep === 0 && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="text-5xl mb-4">👋</div>
              <h1 className="text-2xl font-bold text-white mb-2">
                Hallo {inviteData?.firstName}!
              </h1>
              <p className="text-gray-300">
                Willkommen in der E-Flotte. In 2 Minuten ist dein Auto verbunden.
              </p>
            </div>

            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Passwort erstellen</label>
                  <Input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Mindestens 6 Zeichen"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Passwort bestaetigen</label>
                  <Input
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    placeholder="Passwort wiederholen"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 1: Vehicle */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-white mb-2">Welches Auto faehrst du?</h1>
              <p className="text-gray-300">Waehle deine Fahrzeugmarke</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {VEHICLE_MAKES.map((make) => (
                <button
                  key={make.id}
                  onClick={() => setFormData({ ...formData, vehicleMake: make.id })}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    formData.vehicleMake === make.id
                      ? 'border-emerald-500 bg-emerald-500/20'
                      : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
                  }`}
                >
                  <div className="text-2xl mb-1">{make.icon}</div>
                  <div className="text-white font-medium">{make.name}</div>
                </button>
              ))}
            </div>

            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Modell</label>
                  <Input
                    value={formData.vehicleModel}
                    onChange={(e) => setFormData({ ...formData, vehicleModel: e.target.value })}
                    placeholder="z.B. Model 3, ID.4, i4..."
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    Kennzeichen (optional)
                  </label>
                  <Input
                    value={formData.licensePlate}
                    onChange={(e) => setFormData({ ...formData, licensePlate: e.target.value })}
                    placeholder="z.B. M-EV 1234"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 2: Address */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-white mb-2">Wo wohnst du?</h1>
              <p className="text-gray-300">
                Damit wir Home-Charging automatisch erkennen koennen
              </p>
            </div>

            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Heimadresse</label>
                  <Input
                    value={formData.homeAddress}
                    onChange={(e) => setFormData({ ...formData, homeAddress: e.target.value })}
                    placeholder="Musterstr. 123, 80331 Muenchen"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Diese Adresse wird fuer die automatische Erkennung von Home-Charging verwendet.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 3: Tariff */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-white mb-2">Dein Stromtarif</h1>
              <p className="text-gray-300">Fuer die korrekte Erstattungsberechnung</p>
            </div>

            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Preis pro kWh (EUR)</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.1"
                    max="1"
                    value={formData.electricityTariff}
                    onChange={(e) =>
                      setFormData({ ...formData, electricityTariff: parseFloat(e.target.value) })
                    }
                    placeholder="0.32"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Den Preis findest du auf deiner Stromrechnung (aktueller Durchschnitt: 0.32 EUR/kWh)
                  </p>
                </div>

                <div className="p-4 bg-emerald-50 rounded-lg">
                  <div className="text-sm font-medium text-emerald-800">Geschaetzte monatliche Erstattung</div>
                  <div className="text-2xl font-bold text-emerald-600">
                    ca. {(formData.electricityTariff * 200).toFixed(0)} EUR
                  </div>
                  <div className="text-xs text-emerald-700">Bei ca. 200 kWh Home-Charging/Monat</div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 4: Complete */}
        {currentStep === 4 && (
          <div className="space-y-6 text-center">
            <div className="flex justify-center">
              <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-white" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-white">Alles erledigt!</h1>
            <p className="text-gray-300">
              Dein {formData.vehicleMake} {formData.vehicleModel} ist jetzt verbunden. Home-Charging wird automatisch erfasst.
            </p>

            <Card>
              <CardContent className="p-6">
                <div className="text-left space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Fahrzeug</span>
                    <span className="font-medium">
                      {formData.vehicleMake} {formData.vehicleModel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Heimadresse</span>
                    <span className="font-medium">{formData.homeAddress}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Stromtarif</span>
                    <span className="font-medium">{formData.electricityTariff} EUR/kWh</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button className="w-full" onClick={() => navigate('/dashboard')}>
              Zum Dashboard
            </Button>
          </div>
        )}

        {/* Navigation */}
        {currentStep < 4 && (
          <div className="flex gap-4 mt-8">
            {currentStep > 0 && (
              <Button variant="outline" onClick={handleBack} className="flex-1">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Zurueck
              </Button>
            )}
            <Button
              onClick={handleNext}
              className="flex-1"
              disabled={completeMutation.isPending}
            >
              {completeMutation.isPending
                ? 'Wird gespeichert...'
                : currentStep === 3
                ? 'Abschliessen'
                : 'Weiter'}
              {!completeMutation.isPending && <ArrowRight className="w-4 h-4 ml-2" />}
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
