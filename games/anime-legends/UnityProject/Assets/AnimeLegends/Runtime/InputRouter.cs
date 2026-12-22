using UnityEngine;
using UnityEngine.InputSystem;

namespace AnimeLegends
{
    [DefaultExecutionOrder(-100)]
    public sealed class InputRouter : MonoBehaviour
    {
        private static InputRouter instance;

        private InputActionMap gameplay;
        private InputAction move;
        private InputAction mouseLook;
        private InputAction mouseLookHold;
        private InputAction gamepadLook;
        private InputAction jump;
        private InputAction sprint;
        private InputAction attack;
        private InputAction dodge;
        private InputAction skill;
        private InputAction charge;
        private InputAction interact;
        private InputAction map;
        private InputAction slot1;
        private InputAction slot2;
        private InputAction slot3;
        private InputAction slot4;
        private InputAction wardrobe;

        [SerializeField] private float gamepadLookDegreesPerSecond = 190f;

        public static Vector2 MoveValue =>
            instance != null && instance.move != null
                ? instance.move.ReadValue<Vector2>()
                : Vector2.zero;

        public static Vector2 LookDelta
        {
            get
            {
                if (instance == null) return Vector2.zero;

                if (instance.mouseLookHold != null && instance.mouseLookHold.IsPressed())
                    return instance.mouseLook.ReadValue<Vector2>();

                Vector2 stick = instance.gamepadLook.ReadValue<Vector2>();
                return stick * instance.gamepadLookDegreesPerSecond * Time.unscaledDeltaTime;
            }
        }

        public static bool JumpPressed => instance != null && instance.jump.WasPressedThisFrame();
        public static bool SprintHeld => instance != null && instance.sprint.IsPressed();
        public static bool AttackPressed => instance != null && instance.attack.WasPressedThisFrame();
        public static bool DodgePressed => instance != null && instance.dodge.WasPressedThisFrame();
        public static bool SkillPressed => instance != null && instance.skill.WasPressedThisFrame();
        public static bool ChargePressed => instance != null && instance.charge.WasPressedThisFrame();
        public static bool InteractPressed => instance != null && instance.interact.WasPressedThisFrame();
        public static bool MapPressed => instance != null && instance.map.WasPressedThisFrame();
        public static bool WardrobePressed => instance != null && instance.wardrobe.WasPressedThisFrame();
        public static int CharacterSlotPressed
        {
            get
            {
                if (instance == null) return -1;
                if (instance.slot1.WasPressedThisFrame()) return 0;
                if (instance.slot2.WasPressedThisFrame()) return 1;
                if (instance.slot3.WasPressedThisFrame()) return 2;
                if (instance.slot4.WasPressedThisFrame()) return 3;
                return -1;
            }
        }

        private void Awake()
        {
            if (instance != null && instance != this)
            {
                Destroy(this);
                return;
            }

            instance = this;
            CreateActions();
        }

        private void OnEnable()
        {
            if (gameplay != null) gameplay.Enable();
        }

        private void OnDisable()
        {
            if (gameplay != null) gameplay.Disable();
        }

        private void OnDestroy()
        {
            if (instance == this) instance = null;
            if (gameplay != null) gameplay.Dispose();
        }

        private void CreateActions()
        {
            gameplay = new InputActionMap("Gameplay");

            move = gameplay.AddAction("Move", InputActionType.Value, expectedControlType: "Vector2");
            move.AddCompositeBinding("2DVector")
                .With("Up", "<Keyboard>/w")
                .With("Down", "<Keyboard>/s")
                .With("Left", "<Keyboard>/a")
                .With("Right", "<Keyboard>/d");
            move.AddCompositeBinding("2DVector")
                .With("Up", "<Keyboard>/upArrow")
                .With("Down", "<Keyboard>/downArrow")
                .With("Left", "<Keyboard>/leftArrow")
                .With("Right", "<Keyboard>/rightArrow");
            move.AddBinding("<Gamepad>/leftStick");

            mouseLook = gameplay.AddAction("MouseLook", InputActionType.Value, expectedControlType: "Vector2");
            mouseLook.AddBinding("<Mouse>/delta");

            mouseLookHold = gameplay.AddAction("MouseLookHold", InputActionType.Button);
            mouseLookHold.AddBinding("<Mouse>/rightButton");

            gamepadLook = gameplay.AddAction("GamepadLook", InputActionType.Value, expectedControlType: "Vector2");
            gamepadLook.AddBinding("<Gamepad>/rightStick");

            jump = gameplay.AddAction("Jump", InputActionType.Button);
            jump.AddBinding("<Keyboard>/space");
            jump.AddBinding("<Gamepad>/buttonSouth");

            sprint = gameplay.AddAction("Sprint", InputActionType.Button);
            sprint.AddBinding("<Keyboard>/leftShift");
            sprint.AddBinding("<Keyboard>/rightShift");
            sprint.AddBinding("<Gamepad>/leftStickPress");

            attack = gameplay.AddAction("Attack", InputActionType.Button);
            attack.AddBinding("<Keyboard>/j");
            attack.AddBinding("<Mouse>/leftButton");
            attack.AddBinding("<Gamepad>/buttonWest");

            dodge = gameplay.AddAction("Dodge", InputActionType.Button);
            dodge.AddBinding("<Keyboard>/leftCtrl");
            dodge.AddBinding("<Gamepad>/rightShoulder");

            skill = gameplay.AddAction("Skill", InputActionType.Button);
            skill.AddBinding("<Keyboard>/e");
            skill.AddBinding("<Keyboard>/k");
            skill.AddBinding("<Gamepad>/rightTrigger");

            charge = gameplay.AddAction("Charge", InputActionType.Button);
            charge.AddBinding("<Keyboard>/r");
            charge.AddBinding("<Gamepad>/leftTrigger");

            interact = gameplay.AddAction("Interact", InputActionType.Button);
            interact.AddBinding("<Keyboard>/f");
            interact.AddBinding("<Gamepad>/buttonNorth");

            map = gameplay.AddAction("Map", InputActionType.Button);
            map.AddBinding("<Keyboard>/m");
            map.AddBinding("<Keyboard>/tab");
            map.AddBinding("<Gamepad>/select");

            slot1 = gameplay.AddAction("Slot1", InputActionType.Button);
            slot1.AddBinding("<Keyboard>/1");
            slot1.AddBinding("<Gamepad>/dpad/up");

            slot2 = gameplay.AddAction("Slot2", InputActionType.Button);
            slot2.AddBinding("<Keyboard>/2");
            slot2.AddBinding("<Gamepad>/dpad/right");

            slot3 = gameplay.AddAction("Slot3", InputActionType.Button);
            slot3.AddBinding("<Keyboard>/3");
            slot3.AddBinding("<Gamepad>/dpad/down");

            slot4 = gameplay.AddAction("Slot4", InputActionType.Button);
            slot4.AddBinding("<Keyboard>/4");
            slot4.AddBinding("<Gamepad>/dpad/left");

            wardrobe = gameplay.AddAction("Wardrobe", InputActionType.Button);
            wardrobe.AddBinding("<Keyboard>/u");

            gameplay.Enable();
        }
    }
}
