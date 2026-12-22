using UnityEngine;

namespace AnimeLegends
{
    /// <summary>
    /// Procedural placeholder animation for the blockout cast.
    /// It provides distinct idle, walk, sprint, swim, climb and glide poses
    /// until production humanoid rigs and authored clips are integrated.
    /// </summary>
    public sealed class CharacterVisualAnimator : MonoBehaviour
    {
        private PlayerMotor motor;
        private Transform leftArm;
        private Transform rightArm;
        private Transform leftLeg;
        private Transform rightLeg;
        private Transform torso;
        private Transform head;

        private Quaternion leftArmRest;
        private Quaternion rightArmRest;
        private Quaternion leftLegRest;
        private Quaternion rightLegRest;
        private Quaternion torsoRest;
        private Quaternion headRest;
        private Vector3 visualRestPosition;
        private float phase;
        private float locomotionBlend;

        public void Initialize(PlayerMotor playerMotor, Transform leftArmBone,
            Transform rightArmBone, Transform leftLegBone, Transform rightLegBone,
            Transform torsoBone, Transform headBone)
        {
            motor = playerMotor;
            leftArm = leftArmBone;
            rightArm = rightArmBone;
            leftLeg = leftLegBone;
            rightLeg = rightLegBone;
            torso = torsoBone;
            head = headBone;

            if (leftArm != null) leftArmRest = leftArm.localRotation;
            if (rightArm != null) rightArmRest = rightArm.localRotation;
            if (leftLeg != null) leftLegRest = leftLeg.localRotation;
            if (rightLeg != null) rightLegRest = rightLeg.localRotation;
            if (torso != null) torsoRest = torso.localRotation;
            if (head != null) headRest = head.localRotation;
            visualRestPosition = transform.localPosition;
        }

        private void LateUpdate()
        {
            if (motor == null || leftArm == null || rightArm == null ||
                leftLeg == null || rightLeg == null)
                return;

            float deltaTime = Time.deltaTime;
            float speed = motor.HorizontalSpeed;
            float targetBlend = Mathf.InverseLerp(0.18f, motor.IsSprinting ? 7.8f : 5.0f, speed);
            locomotionBlend = Mathf.MoveTowards(locomotionBlend, targetBlend, deltaTime * 6f);

            float cadence = Mathf.Lerp(2.2f, motor.IsSprinting ? 14.5f : 10.2f, locomotionBlend);
            if (motor.IsSwimming) cadence *= 0.72f;
            if (motor.IsClimbing) cadence *= 0.82f;
            phase += deltaTime * cadence;

            float idleBreath = Mathf.Sin(Time.time * 2.0f) * 0.012f;
            float bob = Mathf.Abs(Mathf.Sin(phase)) * 0.055f * locomotionBlend;

            if (motor.IsSwimming)
            {
                float swim = Mathf.Sin(phase) * 20f;
                leftArm.localRotation = leftArmRest * Quaternion.Euler(-12f, 0f, 28f + swim * 0.35f);
                rightArm.localRotation = rightArmRest * Quaternion.Euler(-12f, 0f, -28f - swim * 0.35f);
                leftLeg.localRotation = leftLegRest * Quaternion.Euler(swim, 0f, 0f);
                rightLeg.localRotation = rightLegRest * Quaternion.Euler(-swim, 0f, 0f);
                bob += Mathf.Sin(Time.time * 3.4f) * 0.035f;
            }
            else if (motor.IsClimbing)
            {
                float climb = Mathf.Sin(phase) * 26f;
                leftArm.localRotation = leftArmRest * Quaternion.Euler(-34f + climb, 0f, -12f);
                rightArm.localRotation = rightArmRest * Quaternion.Euler(-34f - climb, 0f, 12f);
                leftLeg.localRotation = leftLegRest * Quaternion.Euler(-climb, 0f, 0f);
                rightLeg.localRotation = rightLegRest * Quaternion.Euler(climb, 0f, 0f);
            }
            else if (motor.IsGliding)
            {
                leftArm.localRotation = leftArmRest * Quaternion.Euler(-12f, 0f, -62f);
                rightArm.localRotation = rightArmRest * Quaternion.Euler(-12f, 0f, 62f);
                leftLeg.localRotation = leftLegRest * Quaternion.Euler(-12f, 0f, -4f);
                rightLeg.localRotation = rightLegRest * Quaternion.Euler(-12f, 0f, 4f);
            }
            else if (!motor.IsGrounded)
            {
                float risePose = motor.VerticalVelocity > 0f ? -22f : 18f;
                leftArm.localRotation = leftArmRest * Quaternion.Euler(risePose, 0f, -18f);
                rightArm.localRotation = rightArmRest * Quaternion.Euler(risePose, 0f, 18f);
                leftLeg.localRotation = leftLegRest * Quaternion.Euler(-18f, 0f, 0f);
                rightLeg.localRotation = rightLegRest * Quaternion.Euler(-18f, 0f, 0f);
            }
            else
            {
                float stride = Mathf.Sin(phase) * 38f * locomotionBlend;
                float counterStride = -stride;
                float armSwing = stride * 0.76f;

                leftLeg.localRotation = leftLegRest * Quaternion.Euler(stride, 0f, 0f);
                rightLeg.localRotation = rightLegRest * Quaternion.Euler(counterStride, 0f, 0f);
                leftArm.localRotation = leftArmRest * Quaternion.Euler(-armSwing, 0f, 0f);
                rightArm.localRotation = rightArmRest * Quaternion.Euler(armSwing, 0f, 0f);

                if (locomotionBlend < 0.06f)
                {
                    float idleSway = Mathf.Sin(Time.time * 1.15f) * 2.2f;
                    leftArm.localRotation = leftArmRest * Quaternion.Euler(0f, 0f, -idleSway);
                    rightArm.localRotation = rightArmRest * Quaternion.Euler(0f, 0f, idleSway);
                }
            }

            transform.localPosition = visualRestPosition + Vector3.up * (idleBreath + bob);

            if (torso != null)
            {
                float lean = motor.IsSprinting ? 7f : 0f;
                if (motor.IsSwimming) lean = 18f;
                if (motor.IsGliding) lean = -8f;
                torso.localRotation = torsoRest * Quaternion.Euler(lean, 0f,
                    Mathf.Sin(Time.time * 1.4f) * 1.4f);
            }

            if (head != null)
            {
                float headLook = motor.IsSwimming ? 8f : 0f;
                head.localRotation = headRest * Quaternion.Euler(-headLook,
                    Mathf.Sin(Time.time * 0.85f) * 2.3f, 0f);
            }
        }
    }
}
