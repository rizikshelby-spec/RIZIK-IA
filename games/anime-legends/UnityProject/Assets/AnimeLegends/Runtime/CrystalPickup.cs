using UnityEngine;

namespace AnimeLegends
{
    public sealed class CrystalPickup : MonoBehaviour
    {
        private string crystalId;
        private float baseHeight;

        public void Initialize(string uniqueId)
        {
            crystalId = uniqueId;
            baseHeight = transform.position.y;
        }

        private void Update()
        {
            transform.Rotate(0f, 85f * Time.deltaTime, 0f, Space.World);
            Vector3 position = transform.position;
            position.y = baseHeight + Mathf.Sin(Time.time * 2.2f) * 0.16f;
            transform.position = position;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (other.GetComponent<PlayerMotor>() == null) return;
            if (!GameProgress.TryCollectCrystal(crystalId)) return;

            MobileHUD.SetStatus("CRISTAL DE ENERGIA COLETADO!");
            Destroy(gameObject);
        }
    }
}
