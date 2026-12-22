using UnityEngine;

namespace AnimeLegends
{
    public sealed class EnemyAgent : MonoBehaviour
    {
        [SerializeField] private float health = 65f;
        [SerializeField] private float moveSpeed = 2.6f;
        [SerializeField] private float attackDistance = 2f;
        [SerializeField] private float attackCooldown = 1.4f;
        [SerializeField] private float elementalDuration = 7f;

        private Transform player;
        private float nextAttack;
        private bool defeated;
        private string enemyId;
        private ElementalType appliedElement;
        private float elementExpiresAt;
        private Vector3 knockbackVelocity;

        public bool IsDefeated => defeated;
        public float Health => health;
        public ElementalType AppliedElement => appliedElement;

        public void Initialize(Transform target, string uniqueId)
        {
            player = target;
            enemyId = uniqueId;
        }

        private void Update()
        {
            if (defeated || player == null) return;

            if (appliedElement != ElementalType.None && Time.time >= elementExpiresAt)
                appliedElement = ElementalType.None;

            if (knockbackVelocity.sqrMagnitude > 0.01f)
            {
                transform.position += knockbackVelocity * Time.deltaTime;
                knockbackVelocity = Vector3.Lerp(knockbackVelocity, Vector3.zero, 7f * Time.deltaTime);
            }

            Vector3 offset = player.position - transform.position;
            offset.y = 0f;
            float distance = offset.magnitude;

            if (distance > attackDistance)
            {
                Vector3 direction = offset.normalized;
                transform.position += direction * moveSpeed * Time.deltaTime;
                if (direction.sqrMagnitude > 0.001f)
                    transform.rotation = Quaternion.Slerp(
                        transform.rotation, Quaternion.LookRotation(direction), 8f * Time.deltaTime);
            }
            else if (Time.time >= nextAttack)
            {
                nextAttack = Time.time + attackCooldown;
                PlayerVitals vitals = player.GetComponent<PlayerVitals>();
                if (vitals != null) vitals.TakeDamage(8f);
            }

            FollowTerrain();
        }

        private void FollowTerrain()
        {
            Terrain terrain = Terrain.activeTerrain;
            if (terrain == null) return;

            Vector3 position = transform.position;
            position.y = terrain.SampleHeight(position) + terrain.transform.position.y + 0.05f;
            transform.position = position;
        }

        public void TakeDamage(float amount)
        {
            if (defeated) return;
            ApplyDamage(amount);
        }

        public void ReceiveMeleeHit(float amount, Vector3 direction, bool finisher)
        {
            if (defeated) return;
            ApplyDamage(amount);
            if (!defeated && finisher)
            {
                Vector3 push = direction;
                push.y = 0f;
                if (push.sqrMagnitude > 0.001f)
                    knockbackVelocity = push.normalized * 7.5f;
            }
        }

        public void ReceiveElementalHit(ElementalType incomingElement, float baseDamage)
        {
            if (defeated) return;

            float totalDamage = baseDamage;
            string reactionName = null;

            if (appliedElement != ElementalType.None &&
                ElementalReactionResolver.TryResolve(appliedElement, incomingElement,
                    out ElementalReactionResult reaction))
            {
                totalDamage += reaction.BonusDamage;
                reactionName = reaction.Name;
            }

            appliedElement = incomingElement;
            elementExpiresAt = Time.time + elementalDuration;
            ApplyDamage(totalDamage);

            if (!defeated && !string.IsNullOrEmpty(reactionName))
                MobileHUD.SetStatus($"{reactionName}! {Mathf.RoundToInt(totalDamage)} de dano.");
            else if (!defeated)
                MobileHUD.SetStatus($"{incomingElement}: {Mathf.RoundToInt(baseDamage)} de dano.");
        }

        private void ApplyDamage(float amount)
        {
            if (defeated) return;
            health = Mathf.Max(0f, health - Mathf.Max(0f, amount));
            if (health <= 0f)
            {
                defeated = true;
                appliedElement = ElementalType.None;
                GameProgress.RegisterEnemyDefeated(enemyId);
                MobileHUD.SetStatus("INIMIGO DERROTADO!");
                Destroy(gameObject, 0.15f);
            }
        }
    }
}
