#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace AnimeLegends.Editor
{
    public static class SceneGenerator
    {
        private const string ScenePath = "Assets/Scenes/AnimeLegendsPrototype.unity";

        [MenuItem("ANIME LEGENDS/Gerar arena jogável")]
        public static void GeneratePrototype()
        {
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
            EnableBothInputBackendsForPrototype();
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android, "com.rizik.animelegends");
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.iOS, "com.rizik.animelegends");

            AssetDatabase.Refresh();
            EditorUtility.DisplayDialog("ANIME LEGENDS",
                "Arena criada! Abra a cena AnimeLegendsPrototype e pressione Play.",
                "OK");
        }

        private static void EnableBothInputBackendsForPrototype()
        {
            PlayerSettings[] settings = Resources.FindObjectsOfTypeAll<PlayerSettings>();
            if (settings == null || settings.Length == 0) return;

            SerializedObject serialized = new SerializedObject(settings[0]);
            SerializedProperty activeInput = serialized.FindProperty("activeInputHandler");
            if (activeInput == null) return;

            // O protótipo ainda usa chamadas antigas de teclado/mouse e o EventSystem legado.
            // "Both" mantém esses controles enquanto fazemos a migração completa para Input Actions.
            if (activeInput.intValue != 2)
            {
                activeInput.intValue = 2;
                serialized.ApplyModifiedProperties();
            }
        }
    }
}
#endif
