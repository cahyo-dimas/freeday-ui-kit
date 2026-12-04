namespace Freeday.Blazor;

/// <summary>Where a card is: its column, its lane (null on a board without swimlanes), its index in the cell.</summary>
public sealed record FdyBoardPlace(string Column, string? Lane, int Index);

/// <summary><c>fdy-board-move</c>, cancelled by <c>FreedayBlazor.boardOn</c> before it reaches .NET: move the card in your state.</summary>
public sealed record FdyBoardMove(string Key, FdyBoardPlace From, FdyBoardPlace To, IReadOnlyList<string> Order, IReadOnlyList<string> FromOrder);

/// <summary><c>fdy-board-open</c>: the card's title was activated.</summary>
public sealed record FdyBoardOpen(string Key, string Column, string? Lane);

/// <summary><c>fdy-board-add</c>: <see cref="Title"/> is the quick-add text, or null for "More…" (open your form).</summary>
public sealed record FdyBoardAdd(string Column, string? Lane, string? Title);

/// <summary><c>fdy-board-collapse</c>: <see cref="Collapsed"/> is the state asked for on <see cref="Column"/>.</summary>
public sealed record FdyBoardCollapse(string Column, bool Collapsed);

/// <summary>Kanban moves as data, mirroring <c>applyBoardMove</c> in the JS adapters case for case.</summary>
public static class FdyBoard
{
    /// <summary>The cards after <paramref name="move"/>: a new list, the input untouched. The moved card
    /// gets <paramref name="withColumn"/> only when its column changes, and lands before the card currently at
    /// <c>move.To.Index</c> among the destination column's other cards, or at the end of the list (also for a negative index).
    /// Positions are tracked by original index, so value-equal cards never collide.</summary>
    /// <exception cref="ArgumentException">No card has <c>move.Key</c>, or the move has a lane (<c>From.Lane</c> or <c>To.Lane</c> is not null):
    /// this overload is for boards without lanes, so use the overload with laneOf and withLane.</exception>
    public static IReadOnlyList<T> ApplyMove<T>(IReadOnlyList<T> cards, FdyBoardMove move,
        Func<T, string> cardKey, Func<T, string> columnOf, Func<T, string, T> withColumn)
    {
        int at = -1;
        for (int i = 0; i < cards.Count; i++)
        {
            if (cardKey(cards[i]) == move.Key) { at = i; break; }
        }
        if (at == -1) throw new ArgumentException($"FdyBoard.ApplyMove: no card has the key \"{move.Key}\".", nameof(move));
        if (move.From.Lane != null || move.To.Lane != null)
            throw new ArgumentException($"FdyBoard.ApplyMove: card \"{move.Key}\" moves on a board with lanes; laneOf is required when the move has lanes, use the overload with laneOf and withLane.", nameof(move));

        T card = cards[at];
        T moved = columnOf(card) == move.To.Column ? card : withColumn(card, move.To.Column);
        List<int> rest = Enumerable.Range(0, cards.Count).Where(i => i != at).ToList();
        List<int> inColumn = rest.Where(i => columnOf(cards[i]) == move.To.Column).ToList();
        int insertAt = move.To.Index >= 0 && move.To.Index < inColumn.Count ? rest.IndexOf(inColumn[move.To.Index]) : rest.Count;

        List<T> result = rest.Select(i => cards[i]).ToList();
        result.Insert(insertAt, moved);
        return result;
    }

    /// <summary>Like the overload without lanes, for a board with swimlanes: <c>move.To.Index</c> is relative to the
    /// destination cell (column and lane, null = unassigned). <paramref name="withLane"/> runs only when the card's lane
    /// changes, after <paramref name="withColumn"/>. Positions are tracked by original index.</summary>
    /// <exception cref="ArgumentException">No card has <c>move.Key</c>.</exception>
    public static IReadOnlyList<T> ApplyMove<T>(IReadOnlyList<T> cards, FdyBoardMove move,
        Func<T, string> cardKey, Func<T, string> columnOf, Func<T, string, T> withColumn,
        Func<T, string?> laneOf, Func<T, string?, T> withLane)
    {
        int at = -1;
        for (int i = 0; i < cards.Count; i++)
        {
            if (cardKey(cards[i]) == move.Key) { at = i; break; }
        }
        if (at == -1) throw new ArgumentException($"FdyBoard.ApplyMove: no card has the key \"{move.Key}\".", nameof(move));

        T card = cards[at];
        string? toLane = move.To.Lane;
        T columned = columnOf(card) == move.To.Column ? card : withColumn(card, move.To.Column);
        T moved = laneOf(card) == toLane ? columned : withLane(columned, toLane);
        List<int> rest = Enumerable.Range(0, cards.Count).Where(i => i != at).ToList();
        List<int> inCell = rest.Where(i => columnOf(cards[i]) == move.To.Column && laneOf(cards[i]) == toLane).ToList();
        int insertAt = move.To.Index >= 0 && move.To.Index < inCell.Count ? rest.IndexOf(inCell[move.To.Index]) : rest.Count;

        List<T> result = rest.Select(i => cards[i]).ToList();
        result.Insert(insertAt, moved);
        return result;
    }
}
