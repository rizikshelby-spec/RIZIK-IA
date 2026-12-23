using System.Collections.Generic;
using UnityEngine;

namespace AnimeLegends
{
    /// <summary>
    /// Drives an authored Humanoid Animator from PlayerMotor.
    /// Keep CharacterVisualAnimator for primitive blockouts; use this component
    /// on production FBX/SkinnedMeshRenderer prefabs with a configured Humanoid Avatar.
    /// </summary>
    [DisallowMultipleComponent]
    [RequireComponent(typeof(Animator))]
    public sealed class HumanoidAnimationDriver : MonoBehaviour
    {
        private static readonly int SpeedHash = Animator.StringToHash("Speed");
        private static readonly int VerticalSpeedHash = Animator.StringToHash("VerticalSpeed");
        private static readonly int GroundedHash = Animator.StringToHash("Grounded");
        private static readonly int SprintingHash = Animator.StringToHash("Sprinting");
        private static readonly int SwimmingHash = Animator.StringToHash("Swimming");
        private static readonly int ClimbingHash = Animator.StringToHash("Climbing");
        private static readonly int GlidingHash = Animator.StringToHash("Gliding");
        private static readonly int AttackHash = Animator.StringToHash("Attack");
        private static readonly int AttackIndexHash = Animator.StringToHash("AttackIndex");
        private static readonly int JumpHash = Animator.StringToHash("Jump");
        private static readonly int LandHash = Animator.StringToHash("Land");
        private static readonly int HitHash = Animator.StringToHash("Hit");
        private static readonly int DodgeHash = Animator.StringToHash("Dodge");
        private static readonly int BlockingHash = Animator.StringToHash("Blocking");

        [SerializeField] private float walkBlendSpeed = 5.2f;
        [SerializeField] private float sprintBlendSpeed = 8.1f;
        [SerializeField] private float damping = 0.12f;

        private Animator animator;
        private PlayerMotor motor;
        private readonly Dictionary<int, AnimatorControllerParameterType> parameters =
            new Dictionary<int, AnimatorControllerParameterType>();
        private bool previousGrounded;

        private void Awake()
        {
            animator = GetComponent<Animator>();
            motor = GetComponentInParent<PlayerMotor>();

            if (animator == null)
            {
                Debug.LogError("HumanoidAnimationDriver precisa de um Animator.", this);
                enabled = false;
                return;
            }

            // Movement is owned by CharacterController/PlayerMotor, never by root motion.
            animator.applyRootMotion = false;

            foreach (AnimatorControllerParameter parameter in animator.parameters)
                parameters[parameter.nameHash] = parameter.type;

            previousGrounded = motor != null && motor.IsGrounded;

            if (!animator.isHuman)
                Debug.LogWarning(
                    "O Animator ainda não usa um Avatar Humanoid configurado. " +
                    "Atribua o FBX e configure Rig > Animation Type = Humanoid.",
                    this);
        }

        private void Update()
        {
            if (animator == null || motor == null)
                return;

            float maxSpeed = motor.IsSprinting ? sprintBlendSpeed : walkBlendSpeed;
            float normalizedSpeed = maxSpeed > 0.01f
                ? Mathf.Clamp01(motor.HorizontalSpeed / maxSpeed)
                : 0f;

            SetFloat(SpeedHash, normalizedSpeed, damping);
            SetFloat(VerticalSpeedHash, motor.VerticalVelocity);
            SetBool(GroundedHash, motor.IsGrounded);
            SetBool(SprintingHash, motor.IsSprinting);
            SetBool(SwimmingHash, motor.IsSwimming);
            SetBool(ClimbingHash, motor.IsClimbing);
            SetBool(GlidingHash, motor.IsGliding);

            if (!motor.IsGrounded && previousGrounded && motor.VerticalVelocity > 0.05f)
                SetTrigger(JumpHash);
            else if (motor.IsGrounded && !previousGrounded)
                SetTrigger(LandHash);

            previousGrounded = motor.IsGrounded;
        }

        public void PlayAttack(int comboIndex = 0)
        {
            SetInteger(AttackIndexHash, Mathf.Max(0, comboIndex));
            SetTrigger(AttackHash);
        }

        public void PlayHit() => SetTrigger(HitHash);
        public void PlayDodge() => SetTrigger(DodgeHash);
        public void SetBlocking(bool blocking) => SetBool(BlockingHash, blocking);

        private void SetFloat(int hash, float value, float damp = 0f)
        {
            if (!HasParameter(hash, AnimatorControllerParameterType.Float)) return;
            if (damp > 0f)
                animator.SetFloat(hash, value, damp, Time.deltaTime);
            else
                animator.SetFloat(hash, value);
        }

        private void SetBool(int hash, bool value)
        {
            if (HasParameter(hash, AnimatorControllerParameterType.Bool))
                animator.SetBool(hash, value);
        }

        private void SetInteger(int hash, int value)
        {
            if (HasParameter(hash, AnimatorControllerParameterType.Int))
                animator.SetInteger(hash, value);
        }

        private void SetTrigger(int hash)
        {
            if (HasParameter(hash, AnimatorControllerParameterType.Trigger))
                animator.SetTrigger(hash);
        }

        private bool HasParameter(int hash, AnimatorControllerParameterType type)
        {
            return parameters.TryGetValue(hash, out AnimatorControllerParameterType actual) &&
                   actual == type;
        }
    }
}
