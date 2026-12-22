namespace AnimeLegends
{
    public enum ElementalType
    {
        None = 0,
        Brasa = 1,
        Mare = 2,
        Trovao = 3,
        Vendaval = 4,
        Rocha = 5,
        Seiva = 6
    }

    public readonly struct ElementalReactionResult
    {
        public readonly string Name;
        public readonly float BonusDamage;

        public ElementalReactionResult(string name, float bonusDamage)
        {
            Name = name;
            BonusDamage = bonusDamage;
        }
    }

    public static class ElementalReactionResolver
    {
        public static bool TryResolve(ElementalType first, ElementalType second, out ElementalReactionResult result)
        {
            if (first == ElementalType.None || second == ElementalType.None || first == second)
            {
                result = default;
                return false;
            }

            bool hasBrasa = first == ElementalType.Brasa || second == ElementalType.Brasa;
            bool hasMare = first == ElementalType.Mare || second == ElementalType.Mare;
            bool hasTrovao = first == ElementalType.Trovao || second == ElementalType.Trovao;
            bool hasVendaval = first == ElementalType.Vendaval || second == ElementalType.Vendaval;
            bool hasRocha = first == ElementalType.Rocha || second == ElementalType.Rocha;
            bool hasSeiva = first == ElementalType.Seiva || second == ElementalType.Seiva;

            if (hasBrasa && hasMare)
                result = new ElementalReactionResult("Névoa Escaldante", 18f);
            else if (hasTrovao && hasMare)
                result = new ElementalReactionResult("Arco Condutor", 22f);
            else if (hasVendaval && hasBrasa)
                result = new ElementalReactionResult("Ciclone Ígneo", 16f);
            else if (hasSeiva && hasMare)
                result = new ElementalReactionResult("Enraizamento", 14f);
            else if (hasRocha && hasTrovao)
                result = new ElementalReactionResult("Fratura Sísmica", 20f);
            else if (hasSeiva && hasBrasa)
                result = new ElementalReactionResult("Combustão Viva", 19f);
            else
            {
                result = default;
                return false;
            }

            return true;
        }
    }
}
