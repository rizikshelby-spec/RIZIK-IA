using UnityEngine;

namespace AnimeLegends
{
    [RequireComponent(typeof(Collider))]
    public sealed class PortalGate : MonoBehaviour
    {
        private void Reset()
        {
            Collider trigger = GetComponent<Collider>();
            trigger.isTrigger = true;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (other.GetComponentInParent<PlayerMotor>() == null) return;

            QuestManager quest = QuestManager.Instance;
            if (quest == null || !quest.IsFirstQuestComplete)
            {
                MobileHUD.SetStatus("PORTAL SELADO — conclua a missão de Eira primeiro.");
                return;
            }

            MobileHUD.SetStatus("PORTAL ATIVADO — a próxima região será construída no próximo capítulo.");
        }
    }
}
