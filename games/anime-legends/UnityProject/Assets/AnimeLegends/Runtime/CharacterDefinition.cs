using UnityEngine;

namespace AnimeLegends
{
    [CreateAssetMenu(fileName = "CharacterDefinition", menuName = "ANIME LEGENDS/Character Definition")]
    public sealed class CharacterDefinition : ScriptableObject
    {
        [SerializeField] private string characterId;
        [SerializeField] private string displayName;
        [SerializeField] private string weapon;
        [SerializeField] private string combatRole;
        [SerializeField] private ElementalType element;
        [SerializeField] private Color identityColor = Color.white;
        [SerializeField] private float maxHealth = 100f;
        [SerializeField] private float attackPower = 20f;
        [SerializeField] private float skillPower = 25f;

        public string CharacterId => characterId;
        public string DisplayName => displayName;
        public string Weapon => weapon;
        public string CombatRole => combatRole;
        public ElementalType Element => element;
        public Color IdentityColor => identityColor;
        public float MaxHealth => maxHealth;
        public float AttackPower => attackPower;
        public float SkillPower => skillPower;

        public void ConfigureRuntime(string id, string name, string weaponName, string role,
            ElementalType characterElement, Color color, float hp, float attack, float skill)
        {
            characterId = id;
            displayName = name;
            weapon = weaponName;
            combatRole = role;
            element = characterElement;
            identityColor = color;
            maxHealth = hp;
            attackPower = attack;
            skillPower = skill;
        }
    }
}
