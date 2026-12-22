using UnityEngine;

namespace AnimeLegends
{
    public sealed class CombatSystem : MonoBehaviour
    {
        [SerializeField] private float energy = 100f;
        [SerializeField] private float maxEnergy = 100f;
        private int comboStep;
        private float lastAttackTime;
        private float nextDodgeTime;

        public float Energy => energy;

        private void Update()
        {
            if (Input.GetKeyDown(KeyCode.J) || Input.GetMouseButtonDown(0)) Attack();
            if (Input.GetKeyDown(KeyCode.Space)) Dodge();
            if (Input.GetKeyDown(KeyCode.K)) KiBlast();
            if (Input.GetKeyDown(KeyCode.R)) ChargeEnergy();
            energy = Mathf.Min(maxEnergy, energy + 3f * Time.deltaTime);
        }

        public void Attack()
        {
            comboStep = Time.time - lastAttackTime <= 1.25f ? (comboStep % 3) + 1 : 1;
            lastAttackTime = Time.time;

            Vector3 origin = transform.position + Vector3.up * 1.1f + transform.forward * 1.1f;
            Collider[] hits = Physics.OverlapSphere(origin, 1.55f);
            float damage = 12f + comboStep * 5f;
            bool hit = false;

            foreach (Collider item in hits)
            {
                EnemyAgent enemy = item.GetComponentInParent<EnemyAgent>();
                if (enemy == null) continue;
                enemy.TakeDamage(damage);
                hit = true;
            }

            MobileHUD.SetStatus(hit ? $"COMBO {comboStep} — ACERTO!" : $"COMBO {comboStep} — aproxime-se do inimigo.");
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
                MobileHUD.SetStatus("Energia insuficiente. Carregue sua energia!");
                return;
            }

            energy -= cost;
            GameObject orb = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            orb.name = "Ki Blast";
            orb.transform.position = transform.position + Vector3.up * 1.35f + transform.forward * 1.15f;
            orb.transform.localScale = Vector3.one * 0.48f;
            Renderer renderer = orb.GetComponent<Renderer>();
            Shader projectileShader = Shader.Find("Universal Render Pipeline/Lit");
            if (projectileShader == null) projectileShader = Shader.Find("Standard");
            renderer.material = new Material(projectileShader);
            renderer.material.color = new Color(0.2f, 0.8f, 1f);
            renderer.material.EnableKeyword("_EMISSION");
            renderer.material.SetColor("_EmissionColor", new Color(0.1f, 0.65f, 1f) * 2f);

            Collider oldCollider = orb.GetComponent<Collider>();
            Destroy(oldCollider);
            SphereCollider trigger = orb.AddComponent<SphereCollider>();
            trigger.isTrigger = true;
            Rigidbody body = orb.AddComponent<Rigidbody>();
            body.isKinematic = true;
            body.useGravity = false;
            KiProjectile projectile = orb.AddComponent<KiProjectile>();
            projectile.Launch(transform.forward, 28f);
            MobileHUD.SetStatus("RAJADA KI!");
        }

        public void ChargeEnergy()
        {
            energy = Mathf.Min(maxEnergy, energy + 22f);
            MobileHUD.SetStatus("ENERGIA CARREGADA!");
        }
    }
}
