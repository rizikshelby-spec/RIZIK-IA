using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMotor : MonoBehaviour
    {
        [SerializeField] private float moveSpeed = 6.2f;
        [SerializeField] private float turnSpeed = 13f;
        [SerializeField] private float gravity = -22f;

        private CharacterController controller;
        private Camera viewCamera;
        private float verticalVelocity;

        public void SetCamera(Camera cameraToUse) => viewCamera = cameraToUse;

        private void Awake()
        {
            controller = GetComponent<CharacterController>();
        }

        private void Update()
        {
            Vector2 input = MobileHUD.MoveInput;
            input.x += Input.GetAxisRaw("Horizontal");
            input.y += Input.GetAxisRaw("Vertical");
            input = Vector2.ClampMagnitude(input, 1f);

            Vector3 forward = viewCamera != null ? viewCamera.transform.forward : Vector3.forward;
            Vector3 right = viewCamera != null ? viewCamera.transform.right : Vector3.right;
            forward.y = 0f;
            right.y = 0f;
            forward.Normalize();
            right.Normalize();

            Vector3 move = forward * input.y + right * input.x;
            if (move.sqrMagnitude > 0.001f)
            {
                Quaternion targetRotation = Quaternion.LookRotation(move, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRotation, turnSpeed * Time.deltaTime);
            }

            if (controller.isGrounded && verticalVelocity < 0f)
                verticalVelocity = -2f;

            verticalVelocity += gravity * Time.deltaTime;
            Vector3 velocity = move * moveSpeed;
            velocity.y = verticalVelocity;
            controller.Move(velocity * Time.deltaTime);
        }
    }
}
