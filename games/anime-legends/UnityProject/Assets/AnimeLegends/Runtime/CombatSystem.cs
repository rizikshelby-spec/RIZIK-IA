using UnityEngine;

namespace AnimeLegends
{
    public sealed class CombatSystem : MonoBehaviour
    {
        [SerializeField] private float energy = 100f;
        [SerializeField] private float maxEnergy = 100f;
        [SerializeField] private float passiveEnergyRecovery = 4f;

        private int comboStep;
        private float lastAttackTime;
        private float nextDodgeTime;

        public float Energy => energy;

        private void Update()
        {
            if (InputRouter.AttackPressed) Attack();
            if (InputRouter.DodgePressed) Dodge();
            if (InputRouter.SkillPressed) KiBlast();
            if (InputRouter.ChargePressed) ChargeEnergy();

            energy = Mathf.Min(maxEnergy, energy + passiveEnergyRecovery * Time.deltaTime);
        }

        public void Attack()
        {
            comboStep = Time.time - lastAttackTime <= 1.25f ? (comboStep % 3) + 1 : 1;
            lastAttackTime = Time.time;

            Vector3 origin = transform.position + Vector3.up * 1.1f + transform.forward * 1.1f;
            Collider[] hits = Physics.OverlapSphere(origin, 1.55f);
            CharacterDefinition character = GetComponent<PartyManager>() != null
                ? GetComponent<PartyManager>().ActiveCharacter : null;
            float basePower = character != null ? character.AttackPower : 15f;
            bool finisher = comboStep == 3;
            float damage = basePower + comboStep * 4f + (finisher ? basePower * 0.55f : 0f);
            bool hit = false;

            foreach (Collider item in hits)
            {
                EnemyAgent enemy = item.GetComponentInParent<EnemyAgent>();
                if (enemy != null)
                {
                    enemy.ReceiveMeleeHit(damage, transform.forward, finisher);
                    hit = true;
                    continue;
                }

                BossAgent boss = item.GetComponentInParent<BossAgent>();
                if (boss != null)
                {
                    boss.TakeDamage(finisher ? damage * 1.35f : damage);
                    hit = true;
                }
            }

            string hitMessage = finisher ? "FINALIZADOR!" : "ACERTO!";
            MobileHUD.SetStatus(hit
                ? $"COMBO {comboStep} — {hitMessage} {Mathf.RoundToInt(damage)} de dano."
                : $"COMBO {comboStep} — aproxime-se do inimigo.");
        }

        public void Dodge()
        {
            if (Time.time < nextDodgeTime) return;
            nextDodgeTime = Time.time + 0.8f;
            CharacterController controller = GetComponent<CharacterController>();
            if (controller != null) controller.Move(transform.forward * 3.2f);
            MobileHUD.SetStatus("ESQUIVA!");
        }

        public void KiBlast()
        {
            const float cost = 25f;
            if (energy < cost)
            {
                MobileHUD.SetStatus("Energia insuficiente. Aguarde a recarga!");
                return;
            }

            PartyManager party = GetComponent<PartyManager>();
            CharacterDefinition character = party != null ? party.ActiveCharacter : null;
            ElementalType element = character != null ? character.Element : ElementalType.Brasa;
            float damage = character != null ? character.SkillPower : 28f;
            Color color = character != null ? character.IdentityColor : new Color(0.2f, 0.8f, 1f);

            energy -= cost;
            GameObject orb = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            orb.name = $"Poder elemental — {element}";
            orb.transform.position = transform.position + Vector3.up * 1.35f + transform.forward * 1.15f;
            orb.transform.localScale = Vector3.one * 0.5f;

            Renderer renderer = orb.GetComponent<Renderer>();
            Shader projectileShader = Shader.Find("Universal Render Pipeline/Lit");
            if (projectileShader == null) projectileShader = Shader.Find("Standard");
            renderer.material = new Material(projectileShader);
            renderer.material.color = color;
            renderer.material.EnableKeyword("_EMISSION");
            renderer.material.SetColor("_EmissionColor", color * 1.8f);

            Destroy(orb.GetComponent<Collider>());
            SphereCollider trigger = orb.AddComponent<SphereCollider>();
            trigger.isTrigger = true;
            Rigidbody body = orb.AddComponent<Rigidbody>();
            body.isKinematic = true;
            body.useGravity = false;
            KiProjectile projectile = orb.AddComponent<KiProjectile>();
            projectile.Launch(transform.forward, damage, element);
            MobileHUD.SetStatus($"{element}: poder lançado!");
        }

        public void ChargeEnergy()
        {
            energy = Mathf.Min(maxEnergy, energy + 22f);
            MobileHUD.SetStatus("ENERGIA CARREGADA!");
        }
    }
}
