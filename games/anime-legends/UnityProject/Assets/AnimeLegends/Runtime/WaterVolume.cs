using UnityEngine;

namespace AnimeLegends
{
    // Volume de água: o visual da superfície pode ser independente deste trigger.
    [DisallowMultipleComponent]
    [RequireComponent(typeof(Collider))]
    public sealed class WaterVolume : MonoBehaviour
    {
        private void Reset()
        {
            Collider volume = GetComponent<Collider>();
            volume.isTrigger = true;
        }
    }
}
