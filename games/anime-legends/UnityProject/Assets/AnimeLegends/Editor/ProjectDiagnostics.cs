#if UNITY_EDITOR
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Profile;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace AnimeLegends.Editor
{
    public static class ProjectDiagnostics
    {
        private const string ProjectRoot = "Assets/AnimeLegends";
        private const string PrototypeScene = "Assets/Scenes/AnimeLegendsPrototype.unity";
        private const string ManifestPath = "Packages/manifest.json";

        [MenuItem("ANIME LEGENDS/3 - Diagnosticar projeto")]
        public static void Run()
        {
            List<string> errors = new List<string>();
            List<string> warnings = new List<string>();
            List<string> passed = new List<string>();

            if (GraphicsSettings.defaultRenderPipeline is UniversalRenderPipelineAsset)
                passed.Add("URP atribuído em Graphics.");
            else
                errors.Add("URP não está atribuído em Graphics. Execute ANIME LEGENDS > 1 - Configurar URP multiplataforma.");

            if (!File.Exists(ManifestPath))
            {
                errors.Add("Packages/manifest.json não foi encontrado.");
            }
            else
            {
                string manifest = File.ReadAllText(ManifestPath);
                CheckManifest(manifest, "com.unity.inputsystem", "1.20.2", "Input System", errors, passed);
                CheckManifest(manifest, "com.unity.addressables", "2.10.3", "Addressables", errors, passed);
                CheckManifest(manifest, "com.unity.animation.rigging", "1.3.0", "Animation Rigging", errors, passed);
                CheckManifest(manifest, "com.unity.ugui", "2.0.0", "uGUI", errors, passed);
                CheckManifest(manifest, "com.unity.modules.audio", "1.0.0", "Audio module", errors, passed);
                CheckManifest(manifest, "com.unity.modules.jsonserialize", "1.0.0", "JSON serialization module", errors, passed);
                CheckManifest(manifest, "com.unity.modules.physics", "1.0.0", "Physics module", errors, passed);
                CheckManifest(manifest, "com.unity.modules.terrain", "1.0.0", "Terrain module", errors, passed);
                CheckManifest(manifest, "com.unity.render-pipelines.universal", "17.3.0", "URP package", errors, passed);
                CheckManifest(manifest, "com.unity.ugui", "2.0.0", "Unity UI", errors, passed);
                CheckManifest(manifest, "com.unity.modules.physics", "1.0.0", "Physics module", errors, passed);
                CheckManifest(manifest, "com.unity.modules.terrain", "1.0.0", "Terrain module", errors, passed);
                CheckManifest(manifest, "com.unity.modules.jsonserialize", "1.0.0", "JSON serialization module", errors, passed);
            }

            if (IsInputSystemOnly())
                passed.Add("Active Input Handling está no Input System novo.");
            else
                warnings.Add("Active Input Handling não foi confirmado como Input System novo. Execute a geração da cena ou ajuste Project Settings > Player > Active Input Handling.");

            if (File.Exists(PrototypeScene))
                passed.Add("Cena de protótipo existe.");
            else
                warnings.Add("Cena ainda não foi gerada. Execute ANIME LEGENDS > 2 - Gerar arena de teste.");

            string[] requiredScripts =
            {
                "Runtime/InputRouter.cs",
                "Runtime/GameProgress.cs",
                "Runtime/PlayerMotor.cs",
                "Runtime/ThirdPersonCamera.cs",
                "Runtime/CombatSystem.cs",
                "Runtime/PartyManager.cs",
                "Runtime/QuestManager.cs",
                "Runtime/QuestNpc.cs",
                "Runtime/ElementalType.cs",
                "Runtime/EnemyAgent.cs",
                "Runtime/MobileHUD.cs",
                "Runtime/SafeAreaFitter.cs",
                "Runtime/SaveService.cs",
                "Runtime/PlayerVitals.cs",
                "Runtime/AnimeLegendsBootstrap.cs",
                "Runtime/CrystalPickup.cs",
                "Runtime/KiProjectile.cs",
                "Runtime/ClimbableSurface.cs",
                "Runtime/WaterVolume.cs",
                "Runtime/PortalGate.cs",
                "Runtime/BossAgent.cs",
                "Runtime/CharacterVisualAnimator.cs",
                "Runtime/CharacterWardrobe.cs",
                "Runtime/HumanoidAnimationDriver.cs",
                "Runtime/TreasureChest.cs"
            };

            foreach (string relativePath in requiredScripts)
            {
                string assetPath = ProjectRoot + "/" + relativePath;
                if (File.Exists(assetPath))
                    passed.Add("Script presente: " + relativePath);
                else
                    errors.Add("Script ausente: " + assetPath);
            }

            string report = "VERIFICAÇÃO ANIME LEGENDS\n\n" +
                            "OK (" + passed.Count + ")\n- " + string.Join("\n- ", passed) +
                            "\n\nAVISOS (" + warnings.Count + ")\n- " + (warnings.Count == 0 ? "Nenhum" : string.Join("\n- ", warnings)) +
                            "\n\nERROS (" + errors.Count + ")\n- " + (errors.Count == 0 ? "Nenhum" : string.Join("\n- ", errors));

            Debug.Log(report);
            EditorUtility.DisplayDialog("ANIME LEGENDS — Diagnóstico",
                "OK: " + passed.Count + " | Avisos: " + warnings.Count + " | Erros: " + errors.Count +
                "\n\nO relatório completo foi enviado à Console.",
                "Fechar");
        }

        private static void CheckManifest(string manifest, string packageName, string version,
            string label, List<string> errors, List<string> passed)
        {
            string expected = "\"" + packageName + "\": \"" + version + "\"";
            if (manifest.Contains(expected))
                passed.Add(label + " " + version + " declarado.");
            else
                errors.Add(label + " esperado: " + expected);
        }

        private static bool IsInputSystemOnly()
        {
            PlayerSettings settings = FindActivePlayerSettings();
            if (settings == null) return false;

            SerializedObject serialized = new SerializedObject(settings);
            SerializedProperty activeInput = serialized.FindProperty("activeInputHandler");
            return activeInput != null && activeInput.intValue == 1;
        }

        private static PlayerSettings FindActivePlayerSettings()
        {
            PlayerSettings activeSettings = BuildProfile.GetActiveComponent<PlayerSettings>();
            if (activeSettings != null)
                return activeSettings;

            PlayerSettings[] settings = Resources.FindObjectsOfTypeAll<PlayerSettings>();
            return settings.Length > 0 ? settings[0] : null;
        }
    }
}
#endif
