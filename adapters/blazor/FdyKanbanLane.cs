namespace Freeday.Blazor;

/// <summary>A swimlane row: its key (what <c>LaneOf</c> returns) and its label.</summary>
public sealed record FdyKanbanLane(string Key, string Label);
