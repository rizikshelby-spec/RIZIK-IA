using UnityEngine;

namespace AnimeLegends
{
    public sealed class PlayerVitals : MonoBehaviour
    {
        [SerializeField] private float maxHealth = 100f;
        private float health;

        public float Health => health;

        private void Awake() => health = maxHealth;

        public void TakeDamage(float amount)
        {
            health = Mathf.Max(0f, health - amount);
            if (health <= 0f)
            {
                health = maxHealth;
                transform.position = new Vector3(0f, 0.05f, 8f);
            }
        }
    }
}
