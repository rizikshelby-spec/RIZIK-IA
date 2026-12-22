using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(SphereCollider), typeof(Rigidbody))]
    public sealed class KiProjectile : MonoBehaviour
    {
        [SerializeField] private float speed = 19f;
        [SerializeField] private float lifeTime = 2.2f;
        private float damage = 28f;
        private ElementalType element = ElementalType.Brasa;
        private Vector3 direction;
        private Rigidbody projectileBody;

        private void Awake()
        {
            projectileBody = GetComponent<Rigidbody>();
        }

        public void Launch(Vector3 heading, float hitDamage, ElementalType hitElement)
        {
            direction = heading.normalized;
            damage = hitDamage;
            element = hitElement;
            Destroy(gameObject, lifeTime);
        }

        private void FixedUpdate()
        {
            if (projectileBody == null) return;
            projectileBody.MovePosition(projectileBody.position + direction * speed * Time.fixedDeltaTime);
        }

        private void OnTriggerEnter(Collider other)
        {
            BossAgent boss = other.GetComponentInParent<BossAgent>();
            if (boss != null)
            {
                boss.ReceiveElementalHit(element, damage);
                Destroy(gameObject);
                return;
            }

            EnemyAgent enemy = other.GetComponentInParent<EnemyAgent>();
            if (enemy != null)
            {
                enemy.ReceiveElementalHit(element, damage);
                Destroy(gameObject);
            }
        }
    }
}
