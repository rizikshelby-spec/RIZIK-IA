using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMotor : MonoBehaviour
    {
        [SerializeField] private float walkSpeed = 5.2f;
        [SerializeField] private float sprintSpeed = 8.1f;
        [SerializeField] private float turnSpeed = 14f;
        [SerializeField] private float gravity = -24f;
        [SerializeField] private float jumpHeight = 1.65f;
        [SerializeField] private float maxStamina = 100f;
        [SerializeField] private float sprintDrainPerSecond = 17f;
        [SerializeField] private float staminaRecoveryPerSecond = 13f;

        private CharacterController controller;
        private Camera viewCamera;
        private float verticalVelocity;
        private float stamina;

        public float Stamina => stamina;
        public float MaxStamina => maxStamina;
        public bool IsSprinting { get; private set; }

        public void SetCamera(Camera cameraToUse) => viewCamera = cameraToUse;

        private void Awake()
        {
            controller = GetComponent<CharacterController>();
            stamina = maxStamina;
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
            bool wantsSprint = MobileHUD.SprintToggled || Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
            IsSprinting = wantsSprint && input.sqrMagnitude > 0.04f && stamina > 0f;

            float speed = IsSprinting ? sprintSpeed : walkSpeed;
            if (IsSprinting)
            {
                stamina = Mathf.Max(0f, stamina - sprintDrainPerSecond * Time.deltaTime);
                if (stamina <= 0.01f) MobileHUD.SprintToggled = false;
            }
            else
            {
                stamina = Mathf.Min(maxStamina, stamina + staminaRecoveryPerSecond * Time.deltaTime);
            }

            if (move.sqrMagnitude > 0.001f)
            {
                Quaternion targetRotation = Quaternion.LookRotation(move, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRotation, turnSpeed * Time.deltaTime);
            }

            bool grounded = controller.isGrounded;
            if (grounded && verticalVelocity < 0f)
                verticalVelocity = -2f;

            bool jumpRequested = Input.GetKeyDown(KeyCode.Space) || MobileHUD.ConsumeJumpRequest();
            if (jumpRequested && grounded)
                verticalVelocity = Mathf.Sqrt(jumpHeight * -2f * gravity);

            verticalVelocity += gravity * Time.deltaTime;
            Vector3 velocity = move * speed;
            velocity.y = verticalVelocity;
            controller.Move(velocity * Time.deltaTime);
        }
    }
}
