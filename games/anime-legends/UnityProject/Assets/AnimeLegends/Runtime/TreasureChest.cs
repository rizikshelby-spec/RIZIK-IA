using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(BoxCollider), typeof(Rigidbody))]
    public sealed class TreasureChest : MonoBehaviour
    {
        [SerializeField] private int memoryShardReward = 5;
        [SerializeField] private int aetherFragmentReward = 2;

        private string chestId;
        private Transform lid;
        private bool opened;

        public void Initialize(string uniqueId, Transform lidTransform, int memoryReward, int fragmentReward)
        {
            chestId = uniqueId;
            lid = lidTransform;
            memoryShardReward = Mathf.Max(0, memoryReward);
            aetherFragmentReward = Mathf.Max(0, fragmentReward);

            if (GameProgress.IsChestOpened(chestId))
            {
                opened = true;
                gameObject.SetActive(false);
            }
        }

        private void OnTriggerEnter(Collider other)
        {
            if (opened || other.GetComponent<PlayerMotor>() == null) return;
            Open();
        }

        private void Open()
        {
            if (opened || !GameProgress.TryOpenChest(chestId, memoryShardReward, aetherFragmentReward))
                return;

            opened = true;
            if (lid != null)
                lid.localRotation = Quaternion.Euler(-58f, 0f, 0f);

            MobileHUD.SetStatus(
                $"BAÚ ABERTO! +{memoryShardReward} Ecos de Memória e +{aetherFragmentReward} Fragmentos de Éter.");
        }
    }
}
