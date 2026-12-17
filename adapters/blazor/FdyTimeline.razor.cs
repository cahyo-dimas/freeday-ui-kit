using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>An activity timeline over the kit's timeline enhancer. The events are yours: <see cref="LoadMore"/> and
/// <see cref="Filter"/> change them in your own state, and the feed renders what you pass back.</summary>
public partial class FdyTimeline<TEvent> where TEvent : FdyTimelineEvent
{
    /// <summary>Every event to show; an app record can inherit <see cref="FdyTimelineEvent"/> to carry more fields.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<TEvent> Events { get; set; } = Array.Empty<TEvent>();

    /// <summary>The filter row, one chip per type. Every event's type must be one of them. Null: no row.</summary>
    [Parameter] public IReadOnlyList<FdyTimelineType>? Types { get; set; }

    /// <summary>The chips pressed; null is every type. Bound (<c>@bind-Selected</c>), the parent owns it; otherwise the
    /// component keeps it, starting from this value. It changes only when a selection is applied.</summary>
    [Parameter] public IReadOnlyList<string>? Selected { get; set; }

    /// <summary>A selection was applied (the kit's <c>fdy-timeline-filter</c>).</summary>
    [Parameter] public EventCallback<IReadOnlyList<string>> SelectedChanged { get; set; }

    /// <summary><c>Local</c> hides the types not pressed; <c>Remote</c> runs <see cref="Filter"/>.</summary>
    [Parameter] public FdyTimelineFilterMode FilterMode { get; set; }

    /// <summary>Shows the load button. Needs <see cref="LoadMore"/>.</summary>
    [Parameter] public bool HasMore { get; set; }

    /// <summary>Add the next events to your list. The kit waits for it, then counts, announces and moves focus. Rethrow
    /// a cancellation of your own (a timeout) as a different exception type, because a TaskCanceledException from an
    /// HttpClient timeout is an OperationCanceledException and the feed takes that as an answer.</summary>
    [Parameter] public EventCallback LoadMore { get; set; }

    /// <summary>Remote mode: replace your events with the server's answer for the request's types. A later change, or
    /// the component going away, cancels the request's token. Rethrow a cancellation that does not come from that
    /// token (a timeout) as a different exception type, because a TaskCanceledException from an HttpClient timeout is an
    /// OperationCanceledException and the feed takes that as an answer.</summary>
    [Parameter] public EventCallback<FdyTimelineFilterRequest> Filter { get; set; }

    /// <summary>Loads when the load area comes into view.</summary>
    [Parameter] public bool AutoLoad { get; set; }

    /// <summary>The day heading level, 2 to 6.</summary>
    [Parameter] public int HeadingLevel { get; set; } = 3;

    /// <summary><c>YYYY-MM-DD</c>, for the Today and Yesterday labels. Null: the kit reads the browser's date.</summary>
    [Parameter] public string? Today { get; set; }

    /// <summary>Replaces the title and text of each event.</summary>
    [Parameter] public RenderFragment<TEvent>? ItemTemplate { get; set; }

    /// <summary>Fills each event's <c>&lt;details&gt;</c>.</summary>
    [Parameter] public RenderFragment<TEvent>? DetailsTemplate { get; set; }

    /// <summary>Which events get <c>&lt;details&gt;</c>; default every event. Needs <see cref="DetailsTemplate"/>.</summary>
    [Parameter] public Func<TEvent, bool>? HasDetails { get; set; }

    /// <summary>Any other attribute lands on the root (<c>data-fdy-text-*</c>, <c>id</c>). <c>class</c> is merged with
    /// <c>fdy-timeline-feed</c>; the attributes the component sets itself win.</summary>
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    private IReadOnlyList<FdyTimelineDay<TEvent>> _days = Array.Empty<FdyTimelineDay<TEvent>>();
    private IReadOnlyList<string>? _localSelected;
    private readonly Dictionary<int, CancellationTokenSource> _filters = new();
    private string _boundKey = "";
    private int _token;
    private bool _disposed;

    private string RootClass => AdditionalAttributes is not null
        && AdditionalAttributes.TryGetValue("class", out object? extra) && extra?.ToString() is { Length: > 0 } text
        ? "fdy-timeline-feed " + text
        : "fdy-timeline-feed";

    private string FilterName => FilterMode == FdyTimelineFilterMode.Remote ? "remote" : "local";

    private IReadOnlyList<string> AllValues => Types is null ? Array.Empty<string>() : Types.Select(t => t.Value).ToList();

    private IReadOnlyList<string> Pressed => SelectedChanged.HasDelegate
        ? Selected ?? AllValues
        : _localSelected ?? Selected ?? AllValues;

    private string TypeKey => Types is null ? "" : string.Join("\u0001", Types.Select(t => t.Value + "\u0002" + t.Label));

    /// <summary>Which callbacks exist and which chip row is drawn: when it changes, the feed is bound again.</summary>
    private string BindKey => (LoadMore.HasDelegate ? "1" : "0") + (Filter.HasDelegate ? "1" : "0") + TypeKey;

    private string PressedOf(string value) => Pressed.Contains(value, StringComparer.Ordinal) ? "true" : "false";

    private static string ItemClass(TEvent ev) => ev.Level is { } level
        ? "fdy-timeline__item fdy-timeline__item--" + level.ToString().ToLowerInvariant()
        : "fdy-timeline__item";

    private RenderFragment Heading() => builder =>
    {
        builder.OpenElement(0, "h" + HeadingLevel.ToString(CultureInfo.InvariantCulture));
        builder.AddAttribute(1, "class", "fdy-timeline-feed__date");
        builder.CloseElement();
    };

    /// <summary>Everything the raw render refuses, refused here, so nothing is dropped silently.</summary>
    /// <exception cref="ArgumentOutOfRangeException">HeadingLevel outside 2 to 6, an undefined FilterMode, or an event's
    /// Level outside the enum.</exception>
    /// <exception cref="ArgumentException">A broken event, Remote without Filter, HasMore without LoadMore, HasDetails
    /// without DetailsTemplate, an event type or a selected value that no type has, or a Today that is no real date.</exception>
    protected override void OnParametersSet()
    {
        if (HeadingLevel is < 2 or > 6) throw new ArgumentOutOfRangeException(nameof(HeadingLevel), HeadingLevel, "FdyTimeline: HeadingLevel must be 2 to 6.");
        if (!Enum.IsDefined(FilterMode)) throw new ArgumentOutOfRangeException(nameof(FilterMode), FilterMode, "FdyTimeline: FilterMode must be Local or Remote.");
        if (FilterMode == FdyTimelineFilterMode.Remote && !Filter.HasDelegate) throw new ArgumentException("FdyTimeline: FilterMode Remote needs Filter.", nameof(Filter));
        if (HasMore && !LoadMore.HasDelegate) throw new ArgumentException("FdyTimeline: HasMore needs LoadMore.", nameof(LoadMore));
        if (HasDetails is not null && DetailsTemplate is null) throw new ArgumentException("FdyTimeline: HasDetails needs DetailsTemplate.", nameof(HasDetails));
        if (Today is not null && !DateOnly.TryParseExact(Today, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
        {
            throw new ArgumentException($"FdyTimeline: Today \"{Today}\" is not a real YYYY-MM-DD date.", nameof(Today));
        }
        IReadOnlyList<FdyTimelineDay<TEvent>> days = FdyTimelineLayout.GroupByDay(Events);
        if (Types is not null)
        {
            HashSet<string> values = new(Types.Select(t => t.Value), StringComparer.Ordinal);
            if (values.Count != Types.Count) throw new ArgumentException("FdyTimeline: a value appears twice in Types.", nameof(Types));
            foreach (TEvent ev in Events)
            {
                if (!values.Contains(ev.Type)) throw new ArgumentException($"FdyTimeline: event \"{ev.Key}\" has type \"{ev.Type}\", which no type in Types shows.", nameof(Events));
            }
            /* Only Selected is checked. A selection the component kept may hold a type the app has since dropped; it
               presses no chip, since a chip is drawn per type. */
            foreach (string v in Selected ?? Array.Empty<string>())
            {
                if (!values.Contains(v)) throw new ArgumentException($"FdyTimeline: Selected holds \"{v}\", which is not a value in Types.", nameof(Selected));
            }
        }
        _days = days;
    }

    protected override ValueTask OnHydratedAsync() => Bind();

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!firstRender && Hydrated && !_disposed && BindKey != _boundKey) await Bind();
    }

    /// <summary>init the kit's feed through the bridge, or init it again with the callbacks that exist now.</summary>
    private async ValueTask Bind()
    {
        _boundKey = BindKey;
        int token = await JS.InvokeAsync<int>("FreedayBlazor.timelineOn", Root, Self, LoadMore.HasDelegate, Filter.HasDelegate);
        if (_disposed)
        {
            // Disposed while binding: release it, unless the circuit/runtime is already gone (as in the base class).
            try { await JS.InvokeVoidAsync("FreedayBlazor.off", token); }
            catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
            return;
        }
        _token = token;
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        // A snapshot: a cancel can run HandleFilter's finally, which removes entries, so the loop does not read
        // _filters while that happens.
        foreach (CancellationTokenSource cts in _filters.Values.ToList()) cts.Cancel();
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    /// <summary>Called from JS when the kit loads more; runs <see cref="LoadMore"/>, which re-renders the app's component
    /// before its task completes, so the JS promise resolves after the new events are drawn.</summary>
    [JSInvokable]
    public Task HandleLoadMore() => LoadMore.InvokeAsync();

    /// <summary>Called from JS for a remote filter call <paramref name="id"/>; runs <see cref="Filter"/> with a token
    /// <see cref="HandleCancelFilter"/> cancels. A cancellation of that token was the kit's own request, so it completes
    /// the call, which the kit no longer waits for; any other exception reaches the kit.</summary>
    [JSInvokable]
    public async Task HandleFilter(int id, IReadOnlyList<string> types)
    {
        using CancellationTokenSource cts = new();
        _filters[id] = cts;
        try
        {
            await Filter.InvokeAsync(new FdyTimelineFilterRequest(types, cts.Token));
        }
        catch (OperationCanceledException) when (cts.IsCancellationRequested)
        {
            // The kit aborted this call: nothing to report.
        }
        finally
        {
            _filters.Remove(id);
        }
    }

    /// <summary>Called from JS when the kit aborts filter call <paramref name="id"/>.</summary>
    [JSInvokable]
    public void HandleCancelFilter(int id)
    {
        if (_filters.TryGetValue(id, out CancellationTokenSource? cts)) cts.Cancel();
    }

    /// <summary>Called from JS on <c>fdy-timeline-filter</c>: raises <see cref="SelectedChanged"/>, or keeps the selection
    /// here when it is not bound.</summary>
    [JSInvokable]
    public async Task HandleApplied(FdyTimelineFilterApplied applied)
    {
        if (SelectedChanged.HasDelegate)
        {
            await SelectedChanged.InvokeAsync(applied.Types);
            return;
        }
        _localSelected = applied.Types;
        await InvokeAsync(StateHasChanged);
    }
}
