using System.Text.Json;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.Logging;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A kanban board over the kit's board enhancer. Cards are yours: handle <see cref="OnMove"/>
/// and replace <see cref="Cards"/> (usually with <see cref="FdyBoard.ApplyMove"/>).</summary>
public partial class FdyKanban<TCard>
{
    /// <summary>The columns, left to right. Keys must be unique (a duplicate throws).</summary>
    [Parameter, EditorRequired] public IReadOnlyList<FdyKanbanColumn> Columns { get; set; } = Array.Empty<FdyKanbanColumn>();

    /// <summary>Every card on the board. Replace the list (usually via <see cref="FdyBoard.ApplyMove{T}"/>)
    /// to move one; a card in an unknown column, or a repeated key, is not shown and is logged once.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<TCard> Cards { get; set; } = Array.Empty<TCard>();

    /// <summary>The card's unique key; also the focus anchor across re-renders.</summary>
    [Parameter, EditorRequired] public Func<TCard, string> CardKey { get; set; } = default!;

    /// <summary>The key of the column the card is in.</summary>
    [Parameter, EditorRequired] public Func<TCard, string> ColumnOf { get; set; } = default!;

    /// <summary>The card's title, shown on its open button and announced when it moves.</summary>
    [Parameter, EditorRequired] public Func<TCard, string> Label { get; set; } = default!;

    /// <summary>The board's accessible name.</summary>
    [Parameter, EditorRequired] public string AriaLabel { get; set; } = "";

    /// <summary>Extra content inside each card, after its title.</summary>
    [Parameter] public RenderFragment<TCard>? CardTemplate { get; set; }

    /// <summary>Allowed moves: source column key to the destination keys it may go to. Null allows all.</summary>
    [Parameter] public IReadOnlyDictionary<string, IReadOnlyList<string>>? Transitions { get; set; }

    /// <summary>Render a quick-add region under each column (raises <see cref="OnAdd"/>).</summary>
    [Parameter] public bool Addable { get; set; }

    /// <summary>The swimlane rows, top to bottom. Null = a board without lanes. Keys must be unique (a duplicate throws).</summary>
    [Parameter] public IReadOnlyList<FdyKanbanLane>? Lanes { get; set; }

    /// <summary>The key of the lane the card is in; null or an absent function puts it in the unassigned lane.
    /// A key that is not in <see cref="Lanes"/> hides the card and is logged once.</summary>
    [Parameter] public Func<TCard, string?>? LaneOf { get; set; }

    /// <summary>Refuse every drop that would change a card's lane (needs <see cref="Lanes"/>).</summary>
    [Parameter] public bool LaneLocked { get; set; }

    /// <summary>Show the unassigned row even when no card is in it.</summary>
    [Parameter] public bool ShowUnassigned { get; set; }

    /// <summary>Give each column header a collapse button.</summary>
    [Parameter] public bool Collapsible { get; set; }

    /// <summary>The keys of the collapsed columns. Bound (<c>@bind-Collapsed</c>), the parent owns the state and the DOM
    /// follows only the value it passes back; null keeps the state in the component.</summary>
    [Parameter] public IReadOnlyList<string>? Collapsed { get; set; }

    /// <summary>The collapsed columns the user asked for (the next list).</summary>
    [Parameter] public EventCallback<IReadOnlyList<string>> CollapsedChanged { get; set; }

    /// <summary>A move was asked for. The kit has already cancelled it: replace <see cref="Cards"/> to apply it.</summary>
    [Parameter] public EventCallback<FdyBoardMove> OnMove { get; set; }

    /// <summary>A card's title was activated.</summary>
    [Parameter] public EventCallback<FdyBoardOpen> OnOpen { get; set; }

    /// <summary>The quick-add form was submitted (<c>Title</c> null for "More...").</summary>
    [Parameter] public EventCallback<FdyBoardAdd> OnAdd { get; set; }

    /// <summary>Any other attribute lands on the board root (<c>data-fdy-text-add</c> and the other
    /// string overrides). <c>class</c> is merged with <c>fdy-board</c>; the attributes the component
    /// sets itself (<c>role</c>, <c>aria-label</c>, <c>data-fdy-board</c>) win.</summary>
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    [Inject] private ILogger<FdyKanban<TCard>> Logger { get; set; } = default!;

    private readonly string _group = "fdy-kanban-" + Guid.NewGuid().ToString("N");
    private readonly HashSet<string> _reported = new();
    private Dictionary<string, List<TCard>> _byColumn = new();
    private Dictionary<string, List<TCard>> _byCell = new();
    private List<LaneRow> _rows = new();
    private IReadOnlyList<string> _collapsed = Array.Empty<string>();
    private int _token;
    private bool _disposed;

    private sealed record LaneRow(string? Key, string Label);

    private bool HasLanes => Lanes is not null;

    private string RootClass => AdditionalAttributes is not null
        && AdditionalAttributes.TryGetValue("class", out object? extra) && extra?.ToString() is { Length: > 0 } text
        ? "fdy-board " + text + (HasLanes ? " fdy-board--lanes" : "")
        : HasLanes ? "fdy-board fdy-board--lanes" : "fdy-board";

    private string? TransitionsJson => Transitions is null ? null : JsonSerializer.Serialize(Transitions);

    protected override void OnParametersSet()
    {
        if (Collapsed is not null) _collapsed = Collapsed;
        _byColumn = new Dictionary<string, List<TCard>>();
        _byCell = new Dictionary<string, List<TCard>>();
        foreach (FdyKanbanColumn column in Columns)
        {
            if (!_byColumn.TryAdd(column.Key, new List<TCard>()))
                throw new ArgumentException($"FdyKanban: two columns share the key \"{column.Key}\".", nameof(Columns));
        }
        HashSet<string> laneKeys = new();
        foreach (FdyKanbanLane lane in Lanes ?? Array.Empty<FdyKanbanLane>())
        {
            if (!laneKeys.Add(lane.Key))
                throw new ArgumentException($"FdyKanban: two lanes share the key \"{lane.Key}\".", nameof(Lanes));
        }
        bool anyUnassigned = false;
        HashSet<string> seen = new();
        foreach (TCard card in Cards)
        {
            string key = CardKey(card);
            if (!seen.Add(key))
            {
                if (_reported.Add("dup:" + key))
                    Logger.LogWarning("FdyKanban: two cards share the key {Key}; only the first is shown", key);
                continue;
            }
            string column = ColumnOf(card);
            if (!_byColumn.TryGetValue(column, out List<TCard>? list))
            {
                if (_reported.Add("col:" + key))
                    Logger.LogWarning("FdyKanban: card {Key} is in column {Column}, which is not in Columns; it is not shown", key, column);
                continue;
            }
            string? laneKey = HasLanes ? LaneOf?.Invoke(card) : null;
            if (HasLanes && laneKey is not null && !laneKeys.Contains(laneKey))
            {
                if (_reported.Add("lane:" + key))
                    Logger.LogWarning("FdyKanban: card {Key} is in lane {Lane}, which is not in Lanes; it is not shown", key, laneKey);
                continue;
            }
            list.Add(card);
            if (laneKey is null) anyUnassigned = true;
            string cellId = CellKey(column, laneKey);
            if (!_byCell.TryGetValue(cellId, out List<TCard>? cell)) _byCell[cellId] = cell = new List<TCard>();
            cell.Add(card);
        }
        _rows = new List<LaneRow>();
        if (ShowUnassigned || anyUnassigned) _rows.Add(new LaneRow(null, ""));
        foreach (FdyKanbanLane lane in Lanes ?? Array.Empty<FdyKanbanLane>()) _rows.Add(new LaneRow(lane.Key, lane.Label));
    }

    private static string CellKey(string column, string? lane) => JsonSerializer.Serialize(new string?[] { column, lane });

    private bool IsCollapsed(string column) => _collapsed.Contains(column);

    private string? CollapsedAttr(string column) => IsCollapsed(column) ? "" : null;

    private IReadOnlyList<TCard> CardsIn(string column, string? lane) => _byCell.TryGetValue(CellKey(column, lane), out List<TCard>? list) ? list : Array.Empty<TCard>();

    private IReadOnlyList<TCard> CardsIn(string column) => _byColumn.TryGetValue(column, out List<TCard>? list) ? list : Array.Empty<TCard>();

    protected override async ValueTask OnHydratedAsync()
    {
        int token = await JS.InvokeAsync<int>("FreedayBlazor.boardOn", Root, Self,
            new { move = nameof(HandleMove), open = nameof(HandleOpen), add = nameof(HandleAdd), collapse = nameof(HandleCollapse) });
        if (!_disposed) { _token = token; return; }
        // Disposed while subscribing: release it, unless the circuit/runtime is already gone (as in the base class).
        try { await JS.InvokeVoidAsync("FreedayBlazor.off", token); }
        catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
    }

    /// <summary>New columns are new sortable cells: re-run the (idempotent) hydration after every
    /// render, not only the first.</summary>
    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!firstRender) await JS.InvokeVoidAsync("FreedayBlazor.initAll", Root);
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    /// <summary>Called from JS with the cancelled move; raises <see cref="OnMove"/>.</summary>
    [JSInvokable] public Task HandleMove(FdyBoardMove detail) => OnMove.InvokeAsync(detail);
    /// <summary>Called from JS when a title is activated; raises <see cref="OnOpen"/>.</summary>
    [JSInvokable] public Task HandleOpen(FdyBoardOpen detail) => OnOpen.InvokeAsync(detail);
    /// <summary>Called from JS on quick-add; raises <see cref="OnAdd"/>.</summary>
    [JSInvokable] public Task HandleAdd(FdyBoardAdd detail) => OnAdd.InvokeAsync(detail);

    /// <summary>Called from JS with the collapse the user asked for; raises <see cref="CollapsedChanged"/> with the next list.
    /// Bound (<see cref="Collapsed"/> not null) the state stays the parent's: nothing changes here until it passes a new value.</summary>
    [JSInvokable] public async Task HandleCollapse(FdyBoardCollapse detail)
    {
        IReadOnlyList<string> current = Collapsed ?? _collapsed;
        List<string> next = current.Where(k => k != detail.Column).ToList();
        if (detail.Collapsed) next.Add(detail.Column);
        if (Collapsed is null) { _collapsed = next; await InvokeAsync(StateHasChanged); }
        await CollapsedChanged.InvokeAsync(next);
    }
}
