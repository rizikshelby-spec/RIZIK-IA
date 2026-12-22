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
        public List<string> collectedCrystalIds = new List<string>();
        public List<string> defeatedEnemyIds = new List<string>();
        public bool hasMetGuide;
        public bool firstQuestComplete;
        public int activeCharacterIndex;
        public bool hasPlayerPosition;
        public Vector3 playerPosition;
    }

    public sealed class SaveService : MonoBehaviour
    {
        private const int CurrentSaveVersion = 1;
        private const string SaveFileName = "anime_legends_save.json";

        public static SaveService Instance { get; private set; }
        public GameSaveData Data { get; private set; }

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

        public GameSaveData LoadGame()
        {
            if (Data != null) return Data;

            try
            {
                if (!File.Exists(SavePath))
                {
                    Data = new GameSaveData();
                    return Data;
                }

                string json = File.ReadAllText(SavePath);
                GameSaveData loaded = JsonUtility.FromJson<GameSaveData>(json);

                if (loaded == null || loaded.version != CurrentSaveVersion)
                {
                    string backupPath = SavePath + ".old";
                    if (File.Exists(SavePath))
                        File.Copy(SavePath, backupPath, true);

                    Debug.LogWarning("ANIME LEGENDS: save antigo ou inválido. Um backup foi mantido e um novo save será iniciado.");
                    Data = new GameSaveData();
                    return Data;
                }

                if (loaded.collectedCrystalIds == null)
                    loaded.collectedCrystalIds = new List<string>();
                if (loaded.defeatedEnemyIds == null)
                    loaded.defeatedEnemyIds = new List<string>();

                Data = loaded;
                return Data;
            }
            catch (Exception exception)
            {
                Debug.LogError("ANIME LEGENDS: falha ao ler save: " + exception.Message);
                Data = new GameSaveData();
                return Data;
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
                Data.collectedCrystalIds = GameProgress.GetCollectedCrystalIds();
                Data.defeatedEnemyIds = GameProgress.GetDefeatedEnemyIds();

                QuestManager quest = QuestManager.Instance;
                if (quest != null)
                {
                    Data.hasMetGuide = quest.HasMetGuide;
                    Data.firstQuestComplete = quest.IsFirstQuestComplete;
                }

                PlayerMotor player = FindFirstObjectByType<PlayerMotor>();
                if (player != null)
                {
                    Data.playerPosition = player.transform.position;
                    Data.hasPlayerPosition = true;

                    PartyManager party = player.GetComponent<PartyManager>();
                    if (party != null)
                        Data.activeCharacterIndex = party.ActiveIndex;
                }

                string directory = Path.GetDirectoryName(SavePath);
                if (!string.IsNullOrEmpty(directory))
                    Directory.CreateDirectory(directory);

                string temporaryPath = SavePath + ".tmp";
                File.WriteAllText(temporaryPath, JsonUtility.ToJson(Data, true));

                if (File.Exists(SavePath))
                    File.Delete(SavePath);

                File.Move(temporaryPath, SavePath);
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
