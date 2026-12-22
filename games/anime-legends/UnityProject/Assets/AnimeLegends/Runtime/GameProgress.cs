using System;

namespace AnimeLegends
{
    public static class GameProgress
    {
        public static int Crystals { get; private set; }
        public static int EnemiesDefeated { get; private set; }
        public static event Action Changed;

        public static void AddCrystal()
        {
            Crystals++;
            Changed?.Invoke();
            MobileHUD.RefreshMission();
        }

        public static void EnemyDefeated()
        {
            EnemiesDefeated++;
            Changed?.Invoke();
            MobileHUD.RefreshMission();
        }

        public static void Reset()
        {
            Crystals = 0;
            EnemiesDefeated = 0;
            Changed?.Invoke();
            MobileHUD.RefreshMission();
        }
    }
}
