#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

namespace AnimeLegends.Editor
{
    public static class SceneGenerator
    {
        private const string ScenePath = "Assets/Scenes/AnimeLegendsPrototype.unity";
        private const string SettingsFolder = "Assets/Settings";
        private const string UrpMenuItem = "Assets/Create/Rendering/URP Asset (with Universal Renderer)";

        [MenuItem("ANIME LEGENDS/1 - Configurar URP multiplataforma")]
        public static void ConfigureUrp()
        {
            Directory.CreateDirectory(SettingsFolder);
            AssetDatabase.Refresh();

            string[] guids = AssetDatabase.FindAssets("t:UniversalRenderPipelineAsset", new[] { SettingsFolder });
            if (guids.Length == 0)
            {
                Selection.activeObject = AssetDatabase.LoadAssetAtPath<DefaultAsset>(SettingsFolder);
                bool menuExecuted = EditorApplication.ExecuteMenuItem(UrpMenuItem);
                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh();

                guids = AssetDatabase.FindAssets("t:UniversalRenderPipelineAsset", new[] { SettingsFolder });
                if (!menuExecuted || guids.Length == 0)
                {
                    EditorUtility.DisplayDialog(
                        "ANIME LEGENDS — URP",
                        "O Unity não criou o URP Asset automaticamente. No painel Project, selecione Assets/Settings e use Assets > Create > Rendering > URP Asset (with Universal Renderer). Depois execute este comando novamente.",
                        "Entendi");
                    return;
                }
            }

            string assetPath = AssetDatabase.GUIDToAssetPath(guids[0]);
            UniversalRenderPipelineAsset urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(assetPath);
            if (urp == null)
            {
                EditorUtility.DisplayDialog("ANIME LEGENDS — URP",
                    "O asset encontrado não pôde ser carregado. Crie um URP Asset (with Universal Renderer) na pasta Assets/Settings.",
                    "OK");
                return;
            }

            GraphicsSettings.defaultRenderPipeline = urp;

            int previousQuality = QualitySettings.GetQualityLevel();
            string[] qualityNames = QualitySettings.names;
            for (int i = 0; i < qualityNames.Length; i++)
            {
                QualitySettings.SetQualityLevel(i, false);
                QualitySettings.renderPipeline = urp;
            }

            if (qualityNames.Length > 0)
                QualitySettings.SetQualityLevel(Mathf.Clamp(previousQuality, 0, qualityNames.Length - 1), false);

            EditorUtility.SetDirty(urp);
            AssetDatabase.SaveAssets();
            EditorUtility.DisplayDialog(
                "ANIME LEGENDS — URP configurado",
                "URP Asset criado e atribuído ao Graphics e aos níveis de qualidade. O projeto agora usa o pipeline URP.",
                "OK");
        }

        [MenuItem("ANIME LEGENDS/2 - Gerar arena de teste")]
        public static void GeneratePrototype()
        {
            if (!(GraphicsSettings.defaultRenderPipeline is UniversalRenderPipelineAsset))
            {
                EditorUtility.DisplayDialog(
                    "ANIME LEGENDS",
                    "Configure o URP primeiro usando ANIME LEGENDS > 1 - Configurar URP multiplataforma.",
                    "OK");
                return;
            }

            Directory.CreateDirectory("Assets/Scenes");
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            GameObject bootstrap = new GameObject("ANIME LEGENDS — Inicializador");
            bootstrap.AddComponent<AnimeLegendsBootstrap>();

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(ScenePath, true)
            };

            PlayerSettings.productName = "ANIME LEGENDS";
            PlayerSettings.companyName = "Rizik Studio";
            EnableNewInputBackend();
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android, "com.rizik.animelegends");
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.iOS, "com.rizik.animelegends");

            AssetDatabase.Refresh();
            EditorUtility.DisplayDialog("ANIME LEGENDS",
                "Cena de teste gerada. Abra AnimeLegendsPrototype e pressione Play.",
                "OK");
        }

        private static void EnableNewInputBackend()
        {
            PlayerSettings[] settings = Resources.FindObjectsOfTypeAll<PlayerSettings>();
            if (settings == null || settings.Length == 0)
            {
                Debug.LogWarning("ANIME LEGENDS: não foi possível localizar PlayerSettings para ativar o novo Input System. Verifique Project Settings > Player > Active Input Handling.");
                return;
            }

            SerializedObject serialized = new SerializedObject(settings[0]);
            SerializedProperty activeInput = serialized.FindProperty("activeInputHandler");
            if (activeInput == null)
            {
                Debug.LogWarning("ANIME LEGENDS: a propriedade activeInputHandler não foi encontrada. Verifique Project Settings > Player > Active Input Handling.");
                return;
            }

            // 1 = Input System Package (New). Os scripts do protótipo já usam Input Actions.
            if (activeInput.intValue != 1)
            {
                activeInput.intValue = 1;
                serialized.ApplyModifiedProperties();
            }
        }
    }
}
#endif
