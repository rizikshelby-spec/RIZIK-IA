using UnityEngine;

namespace AnimeLegends
{
    /// <summary>
    /// Lightweight runtime outfit palettes for the prototype characters.
    /// Final production outfits should use authored meshes, materials and cloth rigs.
    /// </summary>
    public sealed class CharacterWardrobe : MonoBehaviour
    {
        private struct OutfitPalette
        {
            public string name;
            public Color fabric;
            public Color trim;

            public OutfitPalette(string outfitName, Color fabricColor, Color trimColor)
            {
                name = outfitName;
                fabric = fabricColor;
                trim = trimColor;
            }
        }

        private static readonly OutfitPalette[] Palettes =
        {
            new OutfitPalette("Noite Carmesim", new Color(0.34f, 0.055f, 0.12f), new Color(0.95f, 0.65f, 0.22f)),
            new OutfitPalette("Rainha de Ônix", new Color(0.075f, 0.07f, 0.13f), new Color(0.62f, 0.48f, 0.92f)),
            new OutfitPalette("Maré Safira", new Color(0.055f, 0.25f, 0.43f), new Color(0.32f, 0.82f, 0.94f)),
            new OutfitPalette("Véu Lunar", new Color(0.62f, 0.69f, 0.78f), new Color(0.96f, 0.82f, 0.48f)),
            new OutfitPalette("Rosa de Batalha", new Color(0.48f, 0.12f, 0.29f), new Color(0.95f, 0.58f, 0.72f)),
            new OutfitPalette("Tempestade Esmeralda", new Color(0.075f, 0.29f, 0.22f), new Color(0.56f, 0.94f, 0.72f))
        };

        private Renderer[] fabricTargets = new Renderer[0];
        private Renderer[] trimTargets = new Renderer[0];
        private MaterialPropertyBlock propertyBlock;
        private int activeOutfit;

        public string CurrentOutfitName => Palettes[activeOutfit].name;
        public int OutfitCount => Palettes.Length;

        public void Initialize(Renderer[] fabricRenderers, Renderer[] trimRenderers, int initialOutfit = 0)
        {
            fabricTargets = fabricRenderers ?? new Renderer[0];
            trimTargets = trimRenderers ?? new Renderer[0];
            propertyBlock = new MaterialPropertyBlock();
            activeOutfit = Mathf.Clamp(initialOutfit, 0, Palettes.Length - 1);
            ApplyPalette();
        }

        public string CycleNext()
        {
            activeOutfit = (activeOutfit + 1) % Palettes.Length;
            ApplyPalette();
            return CurrentOutfitName;
        }

        public string CyclePrevious()
        {
            activeOutfit = (activeOutfit - 1 + Palettes.Length) % Palettes.Length;
            ApplyPalette();
            return CurrentOutfitName;
        }

        private void ApplyPalette()
        {
            if (propertyBlock == null) propertyBlock = new MaterialPropertyBlock();
            OutfitPalette palette = Palettes[activeOutfit];
            ApplyColor(fabricTargets, palette.fabric);
            ApplyColor(trimTargets, palette.trim);
        }

        private void ApplyColor(Renderer[] renderers, Color color)
        {
            for (int i = 0; i < renderers.Length; i++)
            {
                Renderer target = renderers[i];
                if (target == null) continue;

                target.GetPropertyBlock(propertyBlock);
                propertyBlock.SetColor("_BaseColor", color);
                propertyBlock.SetColor("_Color", color);
                target.SetPropertyBlock(propertyBlock);
            }
        }
    }
}
