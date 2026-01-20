import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import api from '@/lib/api';
import { Trophy, Star, Zap, TrendingUp, Medal, Crown, Target, Flame } from 'lucide-react';

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  points: number;
  category: string;
  earned: boolean;
  earnedAt?: string;
}


interface LeaderboardEntry {
  rank: number;
  oderId: string;
  firstName: string;
  lastName: string;
  points: number;
  monthlyPoints: number;
  achievements: number;
  isCurrentUser: boolean;
  change: number;
}

export function GamificationPage() {
  const [profile, setProfile] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myPosition, setMyPosition] = useState<LeaderboardEntry | null>(null);
  const [achievementsByCategory, setAchievementsByCategory] = useState<Record<string, Achievement[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [profileRes, leaderboardRes, achievementsRes] = await Promise.all([
        api.get('/gamification/profile'),
        api.get('/gamification/leaderboard'),
        api.get('/gamification/achievements')
      ]);

      setProfile(profileRes.data.data);
      setLeaderboard(leaderboardRes.data.data.leaderboard);
      setMyPosition(leaderboardRes.data.data.myPosition);
      setAchievementsByCategory(achievementsRes.data.data.byCategory);
    } catch (error) {
      console.error('Failed to load gamification data:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkAchievements = async () => {
    try {
      const res = await api.post('/gamification/check-achievements');
      const newAchievements = res.data.data.newAchievements;

      if (newAchievements.length > 0) {
        alert(`Neue Achievements freigeschaltet: ${newAchievements.map((a: any) => a.name).join(', ')}`);
        loadData();
      } else {
        alert('Keine neuen Achievements freigeschaltet.');
      }
    } catch (error) {
      console.error('Failed to check achievements:', error);
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Crown className="h-5 w-5 text-yellow-500" />;
      case 2: return <Medal className="h-5 w-5 text-gray-400" />;
      case 3: return <Medal className="h-5 w-5 text-amber-600" />;
      default: return <span className="w-5 text-center font-bold text-gray-500">#{rank}</span>;
    }
  };

  const getChangeIndicator = (change: number) => {
    if (change > 0) return <span className="text-green-600 text-sm">+{change}</span>;
    if (change < 0) return <span className="text-red-600 text-sm">{change}</span>;
    return <span className="text-gray-400 text-sm">-</span>;
  };

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      CHARGING: 'Laden',
      DRIVING: 'Fahren',
      SAVINGS: 'Sparen',
      ECO: 'Umwelt',
      SOCIAL: 'Community'
    };
    return labels[category] || category;
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      CHARGING: 'bg-blue-100 text-blue-800',
      DRIVING: 'bg-purple-100 text-purple-800',
      SAVINGS: 'bg-yellow-100 text-yellow-800',
      ECO: 'bg-green-100 text-green-800',
      SOCIAL: 'bg-pink-100 text-pink-800'
    };
    return colors[category] || 'bg-gray-100 text-gray-800';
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
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gamification</h1>
          <p className="text-gray-600 mt-1">Sammle Punkte und erreiche Achievements</p>
        </div>
        <Button onClick={checkAchievements} variant="outline">
          <Target className="h-4 w-4 mr-2" />
          Achievements pruefen
        </Button>
      </div>

      {/* Profil-Uebersicht */}
      {profile && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Level Card */}
          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-white">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                  <span className="text-2xl font-bold text-emerald-600">
                    {profile.level.level}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">{profile.level.title}</p>
                  <p className="text-sm text-gray-600">
                    {profile.points.totalPoints} / {profile.level.nextLevelPoints} Punkte
                  </p>
                  <Progress value={profile.level.progress} className="mt-2 h-2" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Punkte Card */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
                  <Star className="h-6 w-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {profile.points.totalPoints}
                  </p>
                  <p className="text-sm text-gray-600">Gesamtpunkte</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-emerald-600 font-medium">
                +{profile.points.monthlyPoints} diesen Monat
              </p>
            </CardContent>
          </Card>

          {/* Achievements Card */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
                  <Trophy className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {profile.achievements.totalEarned} / {profile.achievements.totalAvailable}
                  </p>
                  <p className="text-sm text-gray-600">Achievements</p>
                </div>
              </div>
              <Progress
                value={(profile.achievements.totalEarned / profile.achievements.totalAvailable) * 100}
                className="mt-3 h-2"
              />
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="achievements" className="space-y-4">
        <TabsList>
          <TabsTrigger value="achievements">Achievements</TabsTrigger>
          <TabsTrigger value="leaderboard">Rangliste</TabsTrigger>
          <TabsTrigger value="stats">Statistiken</TabsTrigger>
        </TabsList>

        {/* Achievements Tab */}
        <TabsContent value="achievements" className="space-y-4">
          {Object.entries(achievementsByCategory).map(([category, achievements]) => (
            <Card key={category}>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Badge className={getCategoryColor(category)}>
                    {getCategoryLabel(category)}
                  </Badge>
                  <span className="text-sm text-gray-500">
                    {achievements.filter(a => a.earned).length} / {achievements.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {achievements.map((achievement) => (
                    <div
                      key={achievement.id}
                      className={`p-3 rounded-lg border transition-colors ${
                        achievement.earned
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-gray-50 border-gray-200 opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">{achievement.icon}</span>
                        <div className="flex-1">
                          <p className={`font-medium ${achievement.earned ? 'text-gray-900' : 'text-gray-500'}`}>
                            {achievement.name}
                          </p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {achievement.description}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <Badge variant="outline" className="text-xs">
                              +{achievement.points} Punkte
                            </Badge>
                            {achievement.earned && achievement.earnedAt && (
                              <span className="text-xs text-emerald-600">
                                {new Date(achievement.earnedAt).toLocaleDateString('de-DE')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* Leaderboard Tab */}
        <TabsContent value="leaderboard">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Organisations-Rangliste
              </CardTitle>
              <CardDescription>Top 10 Fahrer nach Gesamtpunkten</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {leaderboard.map((entry) => (
                  <div
                    key={entry.oderId}
                    className={`flex items-center gap-4 p-3 rounded-lg transition-colors ${
                      entry.isCurrentUser
                        ? 'bg-emerald-50 border border-emerald-200'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="w-8 flex justify-center">
                      {getRankIcon(entry.rank)}
                    </div>
                    <div className="flex-1">
                      <p className={`font-medium ${entry.isCurrentUser ? 'text-emerald-700' : 'text-gray-900'}`}>
                        {entry.firstName} {entry.lastName}
                        {entry.isCurrentUser && <span className="ml-2 text-xs">(Du)</span>}
                      </p>
                      <p className="text-sm text-gray-500">
                        {entry.achievements} Achievements
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900">{entry.points}</p>
                      <p className="text-xs text-gray-500">+{entry.monthlyPoints} diesen Monat</p>
                    </div>
                    <div className="w-10 text-center">
                      {getChangeIndicator(entry.change)}
                    </div>
                  </div>
                ))}
              </div>

              {myPosition && myPosition.rank > 10 && (
                <div className="mt-4 pt-4 border-t">
                  <p className="text-sm text-gray-500 mb-2">Deine Position</p>
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                    <div className="w-8 flex justify-center">
                      <span className="font-bold text-gray-500">#{myPosition.rank}</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-emerald-700">
                        {myPosition.firstName} {myPosition.lastName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900">{myPosition.points}</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Stats Tab */}
        <TabsContent value="stats">
          {profile && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-blue-600" />
                    Lade-Statistiken
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Home-Ladevorgaenge</span>
                      <span className="font-bold">{profile.stats.homeCharges}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Geladene Energie</span>
                      <span className="font-bold">{profile.stats.totalKwh.toFixed(1)} kWh</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Flame className="h-5 w-5 text-orange-600" />
                    Punkte-Regeln
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    {profile.pointRules && Object.entries(profile.pointRules).map(([key, value]) => (
                      <div key={key} className="flex justify-between items-center">
                        <span className="text-gray-600">
                          {key.replace(/_/g, ' ')}
                        </span>
                        <Badge variant="outline">+{value as number} Punkte</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default GamificationPage;
