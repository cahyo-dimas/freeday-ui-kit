namespace Freeday.Blazor;

/// <summary>Where a card is: its column, its lane (null on a board without swimlanes), its index in the cell.</summary>
public sealed record FdyBoardPlace(string Column, string? Lane, int Index);

/// <summary><c>fdy-board-move</c>, cancelled by <c>FreedayBlazor.boardOn</c> before it reaches .NET: move the card in your state.</summary>
public sealed record FdyBoardMove(string Key, FdyBoardPlace From, FdyBoardPlace To, IReadOnlyList<string> Order, IReadOnlyList<string> FromOrder);

/// <summary><c>fdy-board-open</c>: the card's title was activated.</summary>
public sealed record FdyBoardOpen(string Key, string Column, string? Lane);

/// <summary><c>fdy-board-add</c>: <see cref="Title"/> is the quick-add text, or null for "More…" (open your form).</summary>
public sealed record FdyBoardAdd(string Column, string? Lane, string? Title);
