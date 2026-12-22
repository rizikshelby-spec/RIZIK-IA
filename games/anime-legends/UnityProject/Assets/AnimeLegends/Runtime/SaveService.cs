using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace AnimeLegends
{
    [Serializable]
    public sealed class GameSaveData
    {
        public int version = 1;
        public int crystals;
        public int enemiesDefeated;
        public bool bossDefeated;
        public int memoryShards;
        public int aetherFragments;
        public List<string> openedChestIds = new List<string>();
        public List<string> collectedCrystalIds = new List<string>();
        public List<string> defeatedEnemyIds = new List<string>();
        public bool hasMetGuide;
        public bool firstQuestComplete;
        public int activeCharacterIndex;
        public float[] partyHealth = new float[4];
        public bool hasPartyHealth;
        public bool hasPlayerPosition;
        public Vector3 playerPosition;
    }

    public sealed class SaveService : MonoBehaviour
    {
        private const int CurrentSaveVersion = 1;
        private const string SaveFileName = "anime_legends_save.json";

        public static SaveService Instance { get; private set; }
        public GameSaveData Data { get; private set; }

        [SerializeField] private float autosaveInterval = 25f;
        private float nextAutosaveTime;

        private string SavePath => Path.Combine(Application.persistentDataPath, SaveFileName);

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
        }

        private void Update()
        {
            if (Time.unscaledTime < nextAutosaveTime) return;
            nextAutosaveTime = Time.unscaledTime + Mathf.Max(10f, autosaveInterval);
            SaveNow();
        }

        public GameSaveData LoadGame()
        {
            if (Data != null) return Data;

            string backupPath = SavePath + ".bak";
            string temporaryPath = SavePath + ".tmp";

            try
            {
                GameSaveData loaded = TryReadSave(SavePath);
                if (loaded != null)
                {
                    Data = loaded;
                    return Data;
                }

                if (File.Exists(SavePath))
                {
                    // Preserva o arquivo principal inválido antes de tentar recuperar uma cópia.
                    File.Copy(SavePath, SavePath + ".old", true);
                }

                if (TryRestoreCandidate(backupPath))
                    return Data;

                if (TryRestoreCandidate(temporaryPath))
                    return Data;

                if (!File.Exists(SavePath))
                    Debug.LogWarning("ANIME LEGENDS: nenhum save válido encontrado; um novo progresso será iniciado.");

                Data = new GameSaveData();
                return Data;
            }
            catch (Exception exception)
            {
                Debug.LogError("ANIME LEGENDS: falha ao ler ou recuperar save: " + exception.Message);
                Data = new GameSaveData();
                return Data;
            }
        }

        private static GameSaveData TryReadSave(string path)
        {
            if (!File.Exists(path)) return null;

            try
            {
                GameSaveData loaded = JsonUtility.FromJson<GameSaveData>(File.ReadAllText(path));
                if (loaded == null || loaded.version != CurrentSaveVersion)
                    return null;

                if (loaded.collectedCrystalIds == null)
                    loaded.collectedCrystalIds = new List<string>();
                if (loaded.defeatedEnemyIds == null)
                    loaded.defeatedEnemyIds = new List<string>();
                if (loaded.openedChestIds == null)
                    loaded.openedChestIds = new List<string>();
                if (loaded.partyHealth == null)
                {
                    loaded.partyHealth = new float[4];
                    loaded.hasPartyHealth = false;
                }

                return loaded;
            }
            catch
            {
                return null;
            }
        }

        private bool TryRestoreCandidate(string candidatePath)
        {
            GameSaveData candidate = TryReadSave(candidatePath);
            if (candidate == null) return false;

            try
            {
                string directory = Path.GetDirectoryName(SavePath);
                if (!string.IsNullOrEmpty(directory))
                    Directory.CreateDirectory(directory);

                File.Copy(candidatePath, SavePath, true);
                Data = candidate;
                Debug.LogWarning("ANIME LEGENDS: progresso recuperado de " + Path.GetFileName(candidatePath) + ".");
                return true;
            }
            catch (Exception exception)
            {
                Debug.LogError("ANIME LEGENDS: falha ao restaurar " +
                               Path.GetFileName(candidatePath) + ": " + exception.Message);
                return false;
            }
        }

        public void SaveNow()
        {
            if (Data == null) Data = new GameSaveData();

            try
            {
                Data.version = CurrentSaveVersion;
                Data.crystals = GameProgress.Crystals;
                Data.enemiesDefeated = GameProgress.EnemiesDefeated;
                Data.bossDefeated = GameProgress.BossDefeated;
                Data.memoryShards = GameProgress.MemoryShards;
                Data.aetherFragments = GameProgress.AetherFragments;
                Data.openedChestIds = GameProgress.GetOpenedChestIds();
                Data.collectedCrystalIds = GameProgress.GetCollectedCrystalIds();
                Data.defeatedEnemyIds = GameProgress.GetDefeatedEnemyIds();

                QuestManager quest = QuestManager.Instance;
                if (quest != null)
                {
                    Data.hasMetGuide = quest.HasMetGuide;
                    Data.firstQuestComplete = quest.IsFirstQuestComplete;
                }

                PlayerMotor player = FindFirstObjectByType<PlayerMotor>();
                if (player != null && player.CanSavePosition)
                {
                    Data.playerPosition = player.transform.position;
                    Data.hasPlayerPosition = true;
                }

                if (player != null)
                {
                    PartyManager party = player.GetComponent<PartyManager>();
                    if (party != null)
                        Data.activeCharacterIndex = party.ActiveIndex;

                    PlayerVitals vitals = player.GetComponent<PlayerVitals>();
                    if (vitals != null)
                    {
                        Data.partyHealth = vitals.GetHealthValues();
                        Data.hasPartyHealth = true;
                    }
                }

                string directory = Path.GetDirectoryName(SavePath);
                if (!string.IsNullOrEmpty(directory))
                    Directory.CreateDirectory(directory);

                string temporaryPath = SavePath + ".tmp";
                string backupPath = SavePath + ".bak";
                File.WriteAllText(temporaryPath, JsonUtility.ToJson(Data, true));

                bool hadPreviousSave = File.Exists(SavePath);
                if (hadPreviousSave)
                    File.Copy(SavePath, backupPath, true);

                try
                {
                    if (hadPreviousSave)
                        File.Delete(SavePath);

                    File.Move(temporaryPath, SavePath);

                    if (File.Exists(backupPath))
                        File.Delete(backupPath);
                }
                catch
                {
                    if (!File.Exists(SavePath) && File.Exists(backupPath))
                        File.Copy(backupPath, SavePath, true);
                    throw;
                }
            }
            catch (Exception exception)
            {
                Debug.LogError("ANIME LEGENDS: falha ao salvar progresso: " + exception.Message);
            }
        }

        private void OnApplicationPause(bool paused)
        {
            if (paused) SaveNow();
        }

        private void OnApplicationQuit()
        {
            SaveNow();
        }

        private void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }
    }
}
