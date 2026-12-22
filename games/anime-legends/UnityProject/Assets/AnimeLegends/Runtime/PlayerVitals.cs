using UnityEngine;

namespace AnimeLegends
{
    public sealed class PlayerVitals : MonoBehaviour
    {
        private const int PartySize = 4;
        private readonly float[] healthByCharacter = new float[PartySize];
        private PartyManager party;
        private int activeIndex;
        private float maxHealth = 100f;
        private float health = 100f;

        public float Health => health;
        public float MaxHealth => maxHealth;

        public void Initialize(PartyManager partyManager)
        {
            party = partyManager;
            activeIndex = party != null ? party.ActiveIndex : 0;

            for (int i = 0; i < PartySize; i++)
            {
                CharacterDefinition definition = party != null ? party.GetMember(i) : null;
                healthByCharacter[i] = definition != null ? definition.MaxHealth : 100f;
            }

            if (party != null)
                party.ActiveCharacterChanged += OnActiveCharacterChanged;

            ApplyActiveCharacter();
        }

        private void OnDestroy()
        {
            if (party != null)
                party.ActiveCharacterChanged -= OnActiveCharacterChanged;
        }

        private void OnActiveCharacterChanged(CharacterDefinition character)
        {
            if (party != null) activeIndex = party.ActiveIndex;
            ApplyActiveCharacter();
        }

        private void ApplyActiveCharacter()
        {
            CharacterDefinition definition = party != null ? party.ActiveCharacter : null;
            maxHealth = definition != null ? definition.MaxHealth : 100f;
            activeIndex = Mathf.Clamp(activeIndex, 0, PartySize - 1);
            healthByCharacter[activeIndex] = Mathf.Clamp(healthByCharacter[activeIndex], 0f, maxHealth);
            health = healthByCharacter[activeIndex];
        }

        public float[] GetHealthValues()
        {
            float[] copy = new float[PartySize];
            for (int i = 0; i < PartySize; i++)
                copy[i] = healthByCharacter[i];
            return copy;
        }

        public void RestoreHealthValues(float[] savedValues)
        {
            for (int i = 0; i < PartySize; i++)
            {
                CharacterDefinition definition = party != null ? party.GetMember(i) : null;
                float memberMaxHealth = definition != null ? definition.MaxHealth : 100f;

                float value = savedValues != null && i < savedValues.Length
                    ? savedValues[i]
                    : memberMaxHealth;

                healthByCharacter[i] = Mathf.Clamp(value, 0f, memberMaxHealth);
            }

            ApplyActiveCharacter();
        }

        public void TakeDamage(float amount)
        {
            health = Mathf.Max(0f, health - Mathf.Max(0f, amount));
            healthByCharacter[activeIndex] = health;

            if (health <= 0f)
            {
                // Regra temporária para o protótipo: personagem nocauteado retorna com metade da vida.
                health = maxHealth * 0.5f;
                healthByCharacter[activeIndex] = health;
                CharacterController controller = GetComponent<CharacterController>();
                if (controller != null) controller.enabled = false;
                transform.position = new Vector3(0f, 0.05f, 8f);
                if (controller != null) controller.enabled = true;
                MobileHUD.SetStatus("Personagem nocauteado — voltou com metade da vida.");
                SaveService.Instance?.SaveNow();
            }
        }
    }
}
