using UnityEngine;

namespace AnimeLegends
{
    public sealed class EnemyAgent : MonoBehaviour
    {
        [SerializeField] private float health = 45f;
        [SerializeField] private float moveSpeed = 2.6f;
        [SerializeField] private float attackDistance = 2f;
        [SerializeField] private float attackCooldown = 1.4f;

        private Transform player;
        private float nextAttack;
        private bool defeated;

        public bool IsDefeated => defeated;

        public void Initialize(Transform target) => player = target;

        private void Update()
        {
            if (defeated || player == null) return;

            Vector3 offset = player.position - transform.position;
            offset.y = 0f;
            float distance = offset.magnitude;

            if (distance > attackDistance)
            {
                Vector3 direction = offset.normalized;
                transform.position += direction * moveSpeed * Time.deltaTime;
                if (direction.sqrMagnitude > 0.001f)
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(direction), 8f * Time.deltaTime);
            }
            else if (Time.time >= nextAttack)
            {
                nextAttack = Time.time + attackCooldown;
                PlayerVitals vitals = player.GetComponent<PlayerVitals>();
                if (vitals != null) vitals.TakeDamage(8f);
            }
        }

        public void TakeDamage(float amount)
        {
            if (defeated) return;
            health -= amount;
            transform.localScale = Vector3.one * 0.92f;
            if (health <= 0f)
            {
                defeated = true;
                GameProgress.EnemyDefeated();
                Destroy(gameObject, 0.15f);
            }
        }
    }
}
