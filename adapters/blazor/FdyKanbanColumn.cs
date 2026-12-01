namespace Freeday.Blazor;

/// <summary>A board column: its key (what <c>ColumnOf</c> returns), its label, and an optional WIP limit
/// (<see cref="Strict"/> refuses cards over it; otherwise the count only warns).</summary>
public sealed record FdyKanbanColumn(string Key, string Label, int? Limit, bool Strict);
