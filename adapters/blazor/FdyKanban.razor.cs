using System.Text.Json;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.Logging;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A kanban board over the kit's board enhancer. Cards are yours: handle <see cref="OnMove"/>
/// and replace <see cref="Cards"/> (usually with <see cref="FdyBoard.ApplyMove"/>).</summary>
public partial class FdyKanban<TCard>
{
    [Parameter, EditorRequired] public IReadOnlyList<FdyKanbanColumn> Columns { get; set; } = Array.Empty<FdyKanbanColumn>();
    [Parameter, EditorRequired] public IReadOnlyList<TCard> Cards { get; set; } = Array.Empty<TCard>();
    [Parameter, EditorRequired] public Func<TCard, string> CardKey { get; set; } = default!;
    [Parameter, EditorRequired] public Func<TCard, string> ColumnOf { get; set; } = default!;
    [Parameter, EditorRequired] public Func<TCard, string> Label { get; set; } = default!;
    [Parameter, EditorRequired] public string AriaLabel { get; set; } = "";
    [Parameter] public RenderFragment<TCard>? CardTemplate { get; set; }
    [Parameter] public IReadOnlyDictionary<string, IReadOnlyList<string>>? Transitions { get; set; }
    [Parameter] public bool Addable { get; set; }
    [Parameter] public EventCallback<FdyBoardMove> OnMove { get; set; }
    [Parameter] public EventCallback<FdyBoardOpen> OnOpen { get; set; }
    [Parameter] public EventCallback<FdyBoardAdd> OnAdd { get; set; }
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    [Inject] private ILogger<FdyKanban<TCard>> Logger { get; set; } = default!;

    private readonly string _group = "fdy-kanban-" + Guid.NewGuid().ToString("N");
    private readonly HashSet<string> _reported = new();
    private Dictionary<string, List<TCard>> _byColumn = new();
    private int _token;

    private string? TransitionsJson => Transitions is null ? null : JsonSerializer.Serialize(Transitions);

    protected override void OnParametersSet()
    {
        _byColumn = Columns.ToDictionary(c => c.Key, _ => new List<TCard>());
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
            list.Add(card);
        }
    }

    private IReadOnlyList<TCard> CardsIn(string column) => _byColumn.TryGetValue(column, out List<TCard>? list) ? list : Array.Empty<TCard>();

    protected override async ValueTask OnHydratedAsync()
    {
        _token = await JS.InvokeAsync<int>("FreedayBlazor.boardOn", Root, Self,
            new { move = nameof(HandleMove), open = nameof(HandleOpen), add = nameof(HandleAdd) });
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
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    [JSInvokable] public Task HandleMove(FdyBoardMove detail) => OnMove.InvokeAsync(detail);
    [JSInvokable] public Task HandleOpen(FdyBoardOpen detail) => OnOpen.InvokeAsync(detail);
    [JSInvokable] public Task HandleAdd(FdyBoardAdd detail) => OnAdd.InvokeAsync(detail);
}
