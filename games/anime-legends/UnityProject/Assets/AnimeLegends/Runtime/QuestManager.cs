using UnityEngine;

namespace AnimeLegends
{
    public sealed class QuestManager : MonoBehaviour
    {
        public static QuestManager Instance { get; private set; }

        [SerializeField] private int crystalsRequired = 3;
        [SerializeField] private int enemiesRequired = 2;

        public bool HasMetGuide { get; private set; }
        public bool IsFirstQuestComplete { get; private set; }
        public string QuestTitle => "A CICATRIZ DO FIRMAMENTO";

        public string Objective
        {
            get
            {
                if (!HasMetGuide) return "Encontre Eira, a guardiã do vale.";
                if (GameProgress.Crystals < crystalsRequired)
                    return $"Encontre cristais de energia ({GameProgress.Crystals}/{crystalsRequired}).";
                if (GameProgress.EnemiesDefeated < enemiesRequired)
                    return $"Derrote os saqueadores do vazio ({GameProgress.EnemiesDefeated}/{enemiesRequired}).";
                if (!GameProgress.BossDefeated)
                    return "Derrote a Sentinela da Cicatriz junto ao portal.";
                if (!IsFirstQuestComplete) return "Volte até Eira para reativar o portal.";
                return "Missão concluída — o portal para a próxima região está aberto.";
            }
        }

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            GameProgress.Changed += OnProgressChanged;
        }

        public void RestoreState(GameSaveData save)
        {
            if (save == null) return;
            HasMetGuide = save.hasMetGuide;
            IsFirstQuestComplete = save.firstQuestComplete;
            MobileHUD.RefreshMission();
        }

        private void OnDestroy()
        {
            GameProgress.Changed -= OnProgressChanged;
            if (Instance == this) Instance = null;
        }

        private void OnProgressChanged()
        {
            MobileHUD.RefreshMission();
        }

        public void InteractWithGuide()
        {
            if (!HasMetGuide)
            {
                HasMetGuide = true;
                MobileHUD.SetStatus("Eira: A Cicatriz despertou os Ecos. Reúna cristais e afaste os saqueadores para reativar o portal.");
                MobileHUD.RefreshMission();
                SaveService.Instance?.SaveNow();
                return;
            }

            if (GameProgress.Crystals < crystalsRequired)
            {
                MobileHUD.SetStatus($"Eira: ainda faltam {crystalsRequired - GameProgress.Crystals} cristais de energia.");
                return;
            }

            if (GameProgress.EnemiesDefeated < enemiesRequired)
            {
                MobileHUD.SetStatus($"Eira: derrote mais {enemiesRequired - GameProgress.EnemiesDefeated} saqueadores.");
                return;
            }

            if (!GameProgress.BossDefeated)
            {
                MobileHUD.SetStatus("Eira: a Sentinela da Cicatriz ainda guarda o portal. Derrote-a antes de voltar.");
                return;
            }

            if (!IsFirstQuestComplete)
            {
                IsFirstQuestComplete = true;
                MobileHUD.SetStatus("Eira: o portal voltou a funcionar. A jornada por Asterra começou!");
                MobileHUD.RefreshMission();
                SaveService.Instance?.SaveNow();
                return;
            }

            MobileHUD.SetStatus("Eira: o caminho adiante está aberto. Explore o vale e prepare-se para a próxima região.");
        }
    }
}
