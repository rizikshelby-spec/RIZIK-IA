using UnityEngine;

namespace AnimeLegends
{
    public sealed class CrystalPickup : MonoBehaviour
    {
        private void Update()
        {
            transform.Rotate(0f, 85f * Time.deltaTime, 0f, Space.World);
            Vector3 p = transform.position;
            p.y = 1.05f + Mathf.Sin(Time.time * 2.2f) * 0.16f;
            transform.position = p;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (other.GetComponent<PlayerMotor>() == null) return;
            GameProgress.AddCrystal();
            Destroy(gameObject);
        }
    }
}
