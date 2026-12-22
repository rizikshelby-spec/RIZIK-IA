using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMotor : MonoBehaviour
    {
        [SerializeField] private float walkSpeed = 5.2f;
        [SerializeField] private float sprintSpeed = 8.1f;
        [SerializeField] private float turnSpeed = 14f;
        [SerializeField] private float moveAcceleration = 18f;
        [SerializeField] private float moveDeceleration = 24f;
        [SerializeField] private float gravity = -24f;
        [SerializeField] private float jumpHeight = 1.65f;
        [SerializeField] private float maxStamina = 100f;
        [SerializeField] private float sprintDrainPerSecond = 17f;
        [SerializeField] private float staminaRecoveryPerSecond = 13f;
        [SerializeField] private float climbSpeed = 2.4f;
        [SerializeField] private float climbDrainPerSecond = 12f;
        [SerializeField] private float glideFallSpeed = 2.5f;
        [SerializeField] private float glideDrainPerSecond = 8f;

        private CharacterController controller;
        private Camera viewCamera;
        private float verticalVelocity;
        private float stamina;
        private Vector3 smoothedMove;

        public float Stamina => stamina;
        public float MaxStamina => maxStamina;
        public bool IsSprinting { get; private set; }
        public bool IsClimbing { get; private set; }
        public bool IsGliding { get; private set; }
        public bool IsSwimming { get; private set; }
        public float HorizontalSpeed { get; private set; }
        public float VerticalVelocity => verticalVelocity;
        public bool IsGrounded => controller != null && controller.isGrounded;
        public bool CanSavePosition => controller != null && controller.isGrounded &&
                                       !IsSwimming && !IsClimbing && !IsGliding;

        public void SetCamera(Camera cameraToUse) => viewCamera = cameraToUse;

        private void Awake()
        {
            controller = GetComponent<CharacterController>();
            stamina = maxStamina;
        }

        private void Update()
        {
            Vector2 input = Vector2.ClampMagnitude(MobileHUD.MoveInput + InputRouter.MoveValue, 1f);

            Vector3 forward = viewCamera != null ? viewCamera.transform.forward : Vector3.forward;
            Vector3 right = viewCamera != null ? viewCamera.transform.right : Vector3.right;
            forward.y = 0f;
            right.y = 0f;
            forward.Normalize();
            right.Normalize();

            Vector3 desiredMove = forward * input.y + right * input.x;
            float smoothing = desiredMove.sqrMagnitude > 0.001f ? moveAcceleration : moveDeceleration;
            smoothedMove = Vector3.MoveTowards(smoothedMove, desiredMove, smoothing * Time.deltaTime);
            Vector3 move = smoothedMove;
            if (move.sqrMagnitude > 0.001f)
            {
                Quaternion targetRotation = Quaternion.LookRotation(move, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRotation, turnSpeed * Time.deltaTime);
            }

            bool jumpRequested = InputRouter.JumpPressed || MobileHUD.ConsumeJumpRequest();
            bool grounded = controller.isGrounded;
            bool detachedFromClimb = false;

            if (grounded)
            {
                IsGliding = false;
                IsClimbing = false;
                if (verticalVelocity < 0f) verticalVelocity = -2f;
            }

            if (jumpRequested)
            {
                if (grounded)
                {
                    verticalVelocity = Mathf.Sqrt(jumpHeight * -2f * gravity);
                    IsGliding = false;
                }
                else if (!IsClimbing && stamina > 8f)
                {
                    IsGliding = !IsGliding;
                    if (IsGliding) MobileHUD.SetStatus("PLANAGEM ATIVADA — toque em pular para recolher.");
                }
                else if (IsClimbing)
                {
                    IsClimbing = false;
                    verticalVelocity = 3.2f;
                    detachedFromClimb = true;
                }
            }

            if (IsSwimming)
            {
                IsClimbing = false;
                IsGliding = false;
                IsSprinting = false;
                if (jumpRequested) verticalVelocity = 2.2f;
                else verticalVelocity = Mathf.MoveTowards(verticalVelocity, 0f, 5f * Time.deltaTime);

                if (input.sqrMagnitude > 0.04f)
                    stamina = Mathf.Max(0f, stamina - 5f * Time.deltaTime);
                else
                    stamina = Mathf.Min(maxStamina, stamina + 3f * Time.deltaTime);

                Vector3 swimVelocity = move * 3.4f;
                swimVelocity.y = verticalVelocity;
                controller.Move(swimVelocity * Time.deltaTime);
                UpdateHorizontalSpeed();
                MobileHUD.SetStatus("NADANDO — use pular para subir.");
                return;
            }

            if (!detachedFromClimb && TryClimb(input, move)) return;

            bool wantsSprint = MobileHUD.SprintToggled || InputRouter.SprintHeld;
            IsSprinting = wantsSprint && input.sqrMagnitude > 0.04f && stamina > 0f && !IsGliding;
            float speed = IsSprinting ? sprintSpeed : walkSpeed;

            if (IsGliding)
            {
                stamina = Mathf.Max(0f, stamina - glideDrainPerSecond * Time.deltaTime);
                verticalVelocity = Mathf.MoveTowards(
                    verticalVelocity, -glideFallSpeed, -gravity * 0.32f * Time.deltaTime);
                if (stamina <= 0.01f)
                {
                    IsGliding = false;
                    MobileHUD.SetStatus("Fôlego esgotado — planagem encerrada.");
                }
            }
            else
            {
                if (IsSprinting)
                {
                    stamina = Mathf.Max(0f, stamina - sprintDrainPerSecond * Time.deltaTime);
                    if (stamina <= 0.01f) MobileHUD.SprintToggled = false;
                }
                else
                {
                    stamina = Mathf.Min(maxStamina, stamina + staminaRecoveryPerSecond * Time.deltaTime);
                }

                verticalVelocity += gravity * Time.deltaTime;
            }

            Vector3 velocity = move * speed;
            velocity.y = verticalVelocity;
            controller.Move(velocity * Time.deltaTime);
            UpdateHorizontalSpeed();
        }

        private void UpdateHorizontalSpeed()
        {
            if (controller == null) return;
            Vector3 velocity = controller.velocity;
            velocity.y = 0f;
            HorizontalSpeed = velocity.magnitude;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (other.GetComponentInParent<WaterVolume>() == null) return;
            IsSwimming = true;
            IsGliding = false;
            IsClimbing = false;
            verticalVelocity = 0f;
            MobileHUD.SetStatus("ENTROU NA ÁGUA — nade para explorar.");
        }

        private void OnTriggerExit(Collider other)
        {
            if (other.GetComponentInParent<WaterVolume>() == null) return;
            IsSwimming = false;
            verticalVelocity = -1f;
            MobileHUD.SetStatus("Você saiu da água.");
        }

        private bool TryClimb(Vector2 input, Vector3 move)
        {
            if (IsGliding) return false;

            Vector3 origin = transform.position + Vector3.up * 1f + transform.forward * (controller.radius + 0.15f);
            bool hasSurface = Physics.SphereCast(origin, 0.22f, transform.forward,
                out RaycastHit hit, 0.9f, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore) &&
                hit.collider.GetComponentInParent<ClimbableSurface>() != null;

            if (!hasSurface || input.sqrMagnitude < 0.02f || stamina <= 0f)
            {
                IsClimbing = false;
                return false;
            }

            IsClimbing = true;
            IsSprinting = false;
            stamina = Mathf.Max(0f, stamina - climbDrainPerSecond * input.magnitude * Time.deltaTime);

            Vector3 horizontal = transform.right * input.x * climbSpeed * 0.55f;
            Vector3 vertical = Vector3.up * input.y * climbSpeed;
            controller.Move((horizontal + vertical) * Time.deltaTime);
            UpdateHorizontalSpeed();
            verticalVelocity = 0f;

            if (stamina <= 0.01f)
            {
                IsClimbing = false;
                MobileHUD.SetStatus("Fôlego esgotado — solte a parede.");
            }
            else
            {
                MobileHUD.SetStatus("ESCALANDO — controle a direção pelo analógico.");
            }

            return true;
        }
    }
}
