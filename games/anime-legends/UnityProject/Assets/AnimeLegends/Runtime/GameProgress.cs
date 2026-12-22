using System;
using System.Collections.Generic;

namespace AnimeLegends
{
    public static class GameProgress
    {
        private static readonly HashSet<string> collectedCrystalIds = new HashSet<string>();
        private static readonly HashSet<string> defeatedEnemyIds = new HashSet<string>();
        private static readonly HashSet<string> openedChestIds = new HashSet<string>();

        public static int MemoryShards { get; private set; }
        public static int AetherFragments { get; private set; }
        public static int Crystals { get; private set; }
        public static int EnemiesDefeated { get; private set; }
        public static bool BossDefeated { get; private set; }
        public static event Action Changed;

        public static void Reset()
        {
            Crystals = 0;
            EnemiesDefeated = 0;
            MemoryShards = 0;
            AetherFragments = 0;
            BossDefeated = false;
            collectedCrystalIds.Clear();
            defeatedEnemyIds.Clear();
            openedChestIds.Clear();
            Changed?.Invoke();
            MobileHUD.RefreshMission();
        }

        public static void Restore(GameSaveData save)
        {
            Reset();
            if (save == null) return;

            Crystals = Math.Max(0, save.crystals);
            EnemiesDefeated = Math.Max(0, save.enemiesDefeated);
            MemoryShards = Math.Max(0, save.memoryShards);
            AetherFragments = Math.Max(0, save.aetherFragments);
            BossDefeated = save.bossDefeated;

            if (save.collectedCrystalIds != null)
            {
                foreach (string id in save.collectedCrystalIds)
                    if (!string.IsNullOrWhiteSpace(id)) collectedCrystalIds.Add(id);
            }

            if (save.defeatedEnemyIds != null)
            {
                foreach (string id in save.defeatedEnemyIds)
                    if (!string.IsNullOrWhiteSpace(id)) defeatedEnemyIds.Add(id);
            }

            if (save.openedChestIds != null)
            {
                foreach (string id in save.openedChestIds)
                    if (!string.IsNullOrWhiteSpace(id)) openedChestIds.Add(id);
            }

            // Evita inconsistências caso o save tenha contadores antigos ou parciais.
            Crystals = Math.Max(Crystals, collectedCrystalIds.Count);
            EnemiesDefeated = Math.Max(EnemiesDefeated, defeatedEnemyIds.Count);

            Changed?.Invoke();
            MobileHUD.RefreshMission();
        }

        public static bool IsCrystalCollected(string id)
        {
            return !string.IsNullOrWhiteSpace(id) && collectedCrystalIds.Contains(id);
        }

        public static bool IsEnemyDefeated(string id)
        {
            return !string.IsNullOrWhiteSpace(id) && defeatedEnemyIds.Contains(id);
        }

        public static bool IsChestOpened(string id)
        {
            return !string.IsNullOrWhiteSpace(id) && openedChestIds.Contains(id);
        }

        public static bool TryOpenChest(string id, int memoryReward, int fragmentReward)
        {
            if (string.IsNullOrWhiteSpace(id) || !openedChestIds.Add(id))
                return false;

            MemoryShards += Math.Max(0, memoryReward);
            AetherFragments += Math.Max(0, fragmentReward);
            Changed?.Invoke();
            MobileHUD.RefreshInventory();
            SaveService.Instance?.SaveNow();
            return true;
        }

        public static bool TryCollectCrystal(string id)
        {
            if (string.IsNullOrWhiteSpace(id) || !collectedCrystalIds.Add(id))
                return false;

            Crystals++;
            Changed?.Invoke();
            MobileHUD.RefreshMission();
            SaveService.Instance?.SaveNow();
            return true;
        }

        public static bool RegisterEnemyDefeated(string id)
        {
            if (string.IsNullOrWhiteSpace(id) || !defeatedEnemyIds.Add(id))
                return false;

            EnemiesDefeated++;
            Changed?.Invoke();
            MobileHUD.RefreshMission();
            SaveService.Instance?.SaveNow();
            return true;
        }

        public static void RegisterBossDefeated()
        {
            if (BossDefeated) return;
            BossDefeated = true;
            Changed?.Invoke();
            MobileHUD.RefreshMission();
            SaveService.Instance?.SaveNow();
        }

        public static List<string> GetCollectedCrystalIds()
        {
            return new List<string>(collectedCrystalIds);
        }

        public static List<string> GetDefeatedEnemyIds()
        {
            return new List<string>(defeatedEnemyIds);
        }

        public static List<string> GetOpenedChestIds()
        {
            return new List<string>(openedChestIds);
        }
    }
}
