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

        public void Launch(Vector3 heading, float hitDamage, ElementalType hitElement)
        {
            direction = heading.normalized;
            damage = hitDamage;
            element = hitElement;
            Destroy(gameObject, lifeTime);
        }

        private void Update()
        {
            transform.position += direction * speed * Time.deltaTime;
        }

        private void OnTriggerEnter(Collider other)
        {
            EnemyAgent enemy = other.GetComponentInParent<EnemyAgent>();
            if (enemy != null)
            {
                enemy.ReceiveElementalHit(element, damage);
                Destroy(gameObject);
            }
        }
    }
}
