using UnityEngine;

namespace AnimeLegends
{
    public sealed class BossAgent : MonoBehaviour
    {
        [SerializeField] private float maxHealth = 620f;
        [SerializeField] private float moveSpeedPhaseOne = 2.8f;
        [SerializeField] private float moveSpeedPhaseTwo = 4.1f;
        [SerializeField] private float meleeDistance = 3.2f;
        [SerializeField] private float attackWindup = 0.9f;
        [SerializeField] private float phaseOneDamage = 18f;
        [SerializeField] private float phaseTwoDamage = 27f;

        private Transform player;
        private float health;
        private float nextAttackTime;
        private float attackImpactTime;
        private bool attackWindingUp;
        private bool phaseTwo;
        private bool defeated;
        private ElementalType appliedElement;
        private float elementExpiresAt;

        public float Health => health;
        public float MaxHealth => maxHealth;
        public bool IsDefeated => defeated;
        public bool IsAwake => GameProgress.Crystals >= 3 && GameProgress.EnemiesDefeated >= 2;

        public void Initialize(Transform target)
        {
            player = target;
            health = maxHealth;
            nextAttackTime = Time.time + 2f;
        }

        private void Update()
        {
            if (defeated || player == null) return;

            if (!IsAwake)
            {
                MobileHUD.SetBossStatus("SENTINELA DA CICATRIZ", health, maxHealth, false);
                return;
            }

            MobileHUD.SetBossStatus("SENTINELA DA CICATRIZ", health, maxHealth, true);

            if (!phaseTwo && health <= maxHealth * 0.5f)
            {
                phaseTwo = true;
                moveSpeedPhaseTwo += 0.5f;
                MobileHUD.SetStatus("A SENTINELA ENTROU NA FASE 2 — a Cicatriz está instável!");
            }

            if (appliedElement != ElementalType.None && Time.time >= elementExpiresAt)
                appliedElement = ElementalType.None;

            Vector3 difference = player.position - transform.position;
            difference.y = 0f;
            float distance = difference.magnitude;

            if (difference.sqrMagnitude > 0.01f)
            {
                Quaternion facing = Quaternion.LookRotation(difference.normalized, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, facing, 5f * Time.deltaTime);
            }

            if (attackWindingUp)
            {
                if (Time.time >= attackImpactTime)
                    ResolveAttack(distance);
                return;
            }

            if (distance > meleeDistance)
            {
                float speed = phaseTwo ? moveSpeedPhaseTwo : moveSpeedPhaseOne;
                transform.position += difference.normalized * speed * Time.deltaTime;
            }
            else if (Time.time >= nextAttackTime)
            {
                BeginAttack();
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

        private void BeginAttack()
        {
            attackWindingUp = true;
            attackImpactTime = Time.time + attackWindup;
            MobileHUD.SetStatus(phaseTwo
                ? "A SENTINELA PREPARA UMA ONDA DE IMPACTO — ESQUIVE!"
                : "A SENTINELA LEVANTA O BRAÇO — PREPARE A ESQUIVA!");
        }

        private void ResolveAttack(float distance)
        {
            attackWindingUp = false;
            float range = phaseTwo ? 5.4f : 4.1f;

            if (distance <= range)
            {
                PlayerVitals vitals = player.GetComponent<PlayerVitals>();
                if (vitals != null)
                    vitals.TakeDamage(phaseTwo ? phaseTwoDamage : phaseOneDamage);

                MobileHUD.SetStatus(phaseTwo ? "ONDA DE IMPACTO!" : "GOLPE DA SENTINELA!");
            }
            else
            {
                MobileHUD.SetStatus("Você escapou do golpe da Sentinela!");
            }

            nextAttackTime = Time.time + (phaseTwo ? 1.8f : 2.45f);
        }

        public void TakeDamage(float amount)
        {
            if (defeated || !IsAwake) return;
            ApplyDamage(amount);
        }

        public void ReceiveElementalHit(ElementalType incomingElement, float baseDamage)
        {
            if (defeated || !IsAwake) return;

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
            elementExpiresAt = Time.time + 7f;
            ApplyDamage(totalDamage);

            if (!defeated && !string.IsNullOrEmpty(reactionName))
                MobileHUD.SetStatus($"{reactionName}! A Sentinela recebeu {Mathf.RoundToInt(totalDamage)} de dano.");
        }

        private void ApplyDamage(float amount)
        {
            health = Mathf.Max(0f, health - Mathf.Max(0f, amount));
            if (health <= 0f)
            {
                defeated = true;
                appliedElement = ElementalType.None;
                MobileHUD.SetBossStatus("SENTINELA DA CICATRIZ", 0f, maxHealth, false);
                GameProgress.RegisterBossDefeated();
                MobileHUD.SetStatus("SENTINELA DA CICATRIZ DERROTADA! Volte até Eira.");
                Destroy(gameObject, 0.6f);
            }
        }
    }
}
