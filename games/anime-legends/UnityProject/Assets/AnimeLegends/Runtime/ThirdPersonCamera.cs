using UnityEngine;

namespace AnimeLegends
{
    public sealed class ThirdPersonCamera : MonoBehaviour
    {
        [SerializeField] private Transform target;
        [SerializeField] private float distance = 6.5f;
        [SerializeField] private float height = 3.1f;
        [SerializeField] private float followSmooth = 12f;
        [SerializeField] private float lookHeight = 1.35f;

        public void SetTarget(Transform newTarget) => target = newTarget;

        private void LateUpdate()
        {
            if (target == null) return;

            Vector3 desired = target.position - target.forward * distance + Vector3.up * height;
            transform.position = Vector3.Lerp(transform.position, desired, followSmooth * Time.deltaTime);

            Vector3 lookPoint = target.position + Vector3.up * lookHeight;
            Quaternion lookRotation = Quaternion.LookRotation(lookPoint - transform.position, Vector3.up);
            transform.rotation = Quaternion.Slerp(transform.rotation, lookRotation, followSmooth * Time.deltaTime);
        }
    }
}
