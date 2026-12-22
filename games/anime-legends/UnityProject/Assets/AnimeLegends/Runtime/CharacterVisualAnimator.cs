using UnityEngine;

namespace AnimeLegends
{
    public sealed class CharacterVisualAnimator : MonoBehaviour
    {
        private PlayerMotor motor;
        private Transform leftArm;
        private Transform rightArm;
        private Transform leftLeg;
        private Transform rightLeg;
        private Quaternion leftArmRest;
        private Quaternion rightArmRest;
        private Quaternion leftLegRest;
        private Quaternion rightLegRest;
        private float phase;

        public void Initialize(PlayerMotor playerMotor, Transform leftArmBone,
            Transform rightArmBone, Transform leftLegBone, Transform rightLegBone)
        {
            motor = playerMotor;
            leftArm = leftArmBone;
            rightArm = rightArmBone;
            leftLeg = leftLegBone;
            rightLeg = rightLegBone;

            leftArmRest = leftArm.localRotation;
            rightArmRest = rightArm.localRotation;
            leftLegRest = leftLeg.localRotation;
            rightLegRest = rightLeg.localRotation;
        }

        private void LateUpdate()
        {
            if (motor == null || leftArm == null || rightArm == null ||
                leftLeg == null || rightLeg == null)
                return;

            float speed = motor.HorizontalSpeed;
            float blend = Mathf.InverseLerp(0.25f, 4.8f, speed);
            float phaseSpeed = Mathf.Lerp(3.2f, 13f, blend);
            phase += Time.deltaTime * phaseSpeed;

            float stride = Mathf.Sin(phase) * 42f * blend;
            float armSwing = stride * 0.72f;

            leftLeg.localRotation = leftLegRest * Quaternion.Euler(stride, 0f, 0f);
            rightLeg.localRotation = rightLegRest * Quaternion.Euler(-stride, 0f, 0f);
            leftArm.localRotation = leftArmRest * Quaternion.Euler(-armSwing, 0f, 0f);
            rightArm.localRotation = rightArmRest * Quaternion.Euler(armSwing, 0f, 0f);
        }
    }
}
