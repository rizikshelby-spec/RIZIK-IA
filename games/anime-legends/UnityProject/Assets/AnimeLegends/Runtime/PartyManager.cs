using System;
using UnityEngine;

namespace AnimeLegends
{
    public sealed class PartyManager : MonoBehaviour
    {
        private const int PartySize = 4;
        private readonly CharacterDefinition[] members = new CharacterDefinition[PartySize];
        private Renderer avatarRenderer;
        private MaterialPropertyBlock propertyBlock;
        private int activeIndex;

        public event Action<CharacterDefinition> ActiveCharacterChanged;
        public CharacterDefinition ActiveCharacter =>
            activeIndex >= 0 && activeIndex < members.Length ? members[activeIndex] : null;
        public int ActiveIndex => activeIndex;
        public string TeamSummary => BuildPartySummary();

        public void Initialize(Renderer visualRenderer)
        {
            avatarRenderer = visualRenderer;
            propertyBlock = new MaterialPropertyBlock();

            members[0] = Create("aren", "Aren", "Espada", "Atacante", ElementalType.Brasa,
                new Color(1f, 0.34f, 0.16f), 100f, 22f, 30f);
            members[1] = Create("nira", "Nira", "Lança", "Suporte", ElementalType.Mare,
                new Color(0.12f, 0.62f, 1f), 96f, 18f, 24f);
            members[2] = Create("kael", "Kael", "Lâmina pesada", "Quebra-defesa", ElementalType.Trovao,
                new Color(0.62f, 0.32f, 1f), 112f, 25f, 32f);
            members[3] = Create("suri", "Suri", "Foco arcano", "Controle", ElementalType.Vendaval,
                new Color(0.28f, 0.82f, 0.55f), 92f, 19f, 25f);

            activeIndex = 0;
            ApplyVisual();
            ActiveCharacterChanged?.Invoke(ActiveCharacter);
        }

        private static CharacterDefinition Create(string id, string name, string weapon, string role,
            ElementalType element, Color color, float hp, float attack, float skill)
        {
            CharacterDefinition definition = ScriptableObject.CreateInstance<CharacterDefinition>();
            definition.name = name;
            definition.ConfigureRuntime(id, name, weapon, role, element, color, hp, attack, skill);
            return definition;
        }

        private void Update()
        {
            if (Input.GetKeyDown(KeyCode.Alpha1)) SwitchTo(0);
            if (Input.GetKeyDown(KeyCode.Alpha2)) SwitchTo(1);
            if (Input.GetKeyDown(KeyCode.Alpha3)) SwitchTo(2);
            if (Input.GetKeyDown(KeyCode.Alpha4)) SwitchTo(3);
        }

        public void SwitchNext()
        {
            SwitchTo((activeIndex + 1) % members.Length);
        }

        public bool SwitchTo(int index)
        {
            if (index < 0 || index >= members.Length || members[index] == null || index == activeIndex)
                return false;

            activeIndex = index;
            ApplyVisual();
            ActiveCharacterChanged?.Invoke(ActiveCharacter);
            MobileHUD.SetStatus($"Personagem ativo: {ActiveCharacter.DisplayName} — {ActiveCharacter.Element}");
            return true;
        }

        private string BuildPartySummary()
        {
            string summary = "EQUIPE: ";
            for (int i = 0; i < members.Length; i++)
            {
                if (members[i] == null) continue;
                summary += (i + 1) + " " + members[i].DisplayName;
                if (i == activeIndex) summary += " ★";
                if (i < members.Length - 1) summary += "   ";
            }
            return summary;
        }

        private void ApplyVisual()
        {
            if (avatarRenderer == null || ActiveCharacter == null) return;

            avatarRenderer.GetPropertyBlock(propertyBlock);
            propertyBlock.SetColor("_BaseColor", ActiveCharacter.IdentityColor);
            propertyBlock.SetColor("_Color", ActiveCharacter.IdentityColor);
            avatarRenderer.SetPropertyBlock(propertyBlock);
            MobileHUD.SetPartyInfo(BuildPartySummary());
        }
    }
}
