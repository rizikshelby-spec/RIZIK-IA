using UnityEngine;

namespace AnimeLegends
{
    public sealed class ThirdPersonCamera : MonoBehaviour
    {
        [SerializeField] private Transform target;
        [SerializeField] private float distance = 6.2f;
        [SerializeField] private float targetHeight = 1.5f;
        [SerializeField] private float pitch = 18f;
        [SerializeField] private float minPitch = 8f;
        [SerializeField] private float maxPitch = 68f;
        [SerializeField] private float lookSensitivity = 0.14f;
        [SerializeField] private float followSmooth = 14f;
        [SerializeField] private float collisionRadius = 0.24f;
        [SerializeField] private LayerMask collisionMask = Physics.DefaultRaycastLayers;

        private float yaw;
        private bool initialized;

        public void SetTarget(Transform newTarget)
        {
            target = newTarget;
            if (target != null)
            {
                yaw = target.eulerAngles.y;
                initialized = true;
            }
        }

        private void LateUpdate()
        {
            if (target == null) return;
            if (!initialized) SetTarget(target);

            Vector2 look = MobileHUD.ConsumeLookDelta();
            if (Input.GetMouseButton(1))
            {
                look.x += Input.GetAxisRaw("Mouse X") * 12f;
                look.y += Input.GetAxisRaw("Mouse Y") * 12f;
            }

            yaw += look.x * lookSensitivity;
            pitch = Mathf.Clamp(pitch - look.y * lookSensitivity, minPitch, maxPitch);

            Quaternion orbit = Quaternion.Euler(pitch, yaw, 0f);
            Vector3 focus = target.position + Vector3.up * targetHeight;
            Vector3 backwards = orbit * Vector3.back;
            Vector3 desiredOffset = backwards * distance;
            float allowedDistance = distance;

            if (Physics.SphereCast(focus, collisionRadius, desiredOffset.normalized,
                    out RaycastHit hit, distance, collisionMask, QueryTriggerInteraction.Ignore))
            {
                allowedDistance = Mathf.Max(1.1f, hit.distance - collisionRadius);
            }

            Vector3 desiredPosition = focus + backwards * allowedDistance;
            transform.position = Vector3.Lerp(transform.position, desiredPosition, followSmooth * Time.deltaTime);
            transform.rotation = Quaternion.LookRotation(focus - transform.position, Vector3.up);
        }
    }
}
