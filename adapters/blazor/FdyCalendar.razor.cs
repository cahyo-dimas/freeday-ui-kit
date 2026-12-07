using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>An event calendar (Month and Agenda) over the kit's calendar enhancer. The events, the month and the view
/// are yours: handle <see cref="MonthChanged"/> (usually <c>@bind-Month</c>) and the calendar renders the month you
/// pass back.</summary>
public partial class FdyCalendar<TEvent>
{
    /// <summary>Every event to show, any shape; the accessors below read it.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<TEvent> Events { get; set; } = Array.Empty<TEvent>();

    /// <summary>The event's unique key: the key <see cref="OnOpen"/> reports and the anchor focus follows.</summary>
    [Parameter, EditorRequired] public Func<TEvent, string> EventKey { get; set; } = default!;

    /// <summary>The start, wall-clock: <c>YYYY-MM-DD</c> (all-day) or <c>YYYY-MM-DDTHH:mm</c> (timed). A zone throws.</summary>
    [Parameter, EditorRequired] public Func<TEvent, string> StartOf { get; set; } = default!;

    /// <summary>The end: inclusive for all-day, exclusive for timed. Null, or no function, is one day or a point in time.</summary>
    [Parameter] public Func<TEvent, string?>? EndOf { get; set; }

    /// <summary>Whether the event is all-day. Default: whether <see cref="StartOf"/> has no time.</summary>
    [Parameter] public Func<TEvent, bool>? AllDayOf { get; set; }

    /// <summary>The event's level; null is neutral.</summary>
    [Parameter] public Func<TEvent, FdyCalendarLevel?>? LevelOf { get; set; }

    /// <summary>Marks the event <c>data-locked</c>: with <see cref="Movable"/> it gets no Move button and never starts a drag.</summary>
    [Parameter] public Func<TEvent, bool>? LockedOf { get; set; }

    /// <summary>The month shown, <c>YYYY-MM</c>. Controlled: navigation only raises <see cref="MonthChanged"/>.</summary>
    [Parameter, EditorRequired] public string Month { get; set; } = "";

    /// <summary>The month the user asked for (Previous, Next, Today, a keyboard step past the grid).</summary>
    [Parameter] public EventCallback<string> MonthChanged { get; set; }

    /// <summary>The view. With <see cref="ViewChanged"/> bound (<c>@bind-View</c>) the parent owns it and may keep the old
    /// one; without it the component keeps the view, starting from this value.</summary>
    [Parameter] public FdyCalendarView View { get; set; }

    /// <summary>The view the user asked for.</summary>
    [Parameter] public EventCallback<FdyCalendarView> ViewChanged { get; set; }

    /// <summary>The grid's first column.</summary>
    [Parameter] public FdyWeekStart WeekStart { get; set; }

    /// <summary>Rows a day shows before "+N more"; an integer of at least 2.</summary>
    [Parameter] public int MaxPerDay { get; set; } = 3;

    /// <summary><c>YYYY-MM-DD</c>. Null reads the browser's date (<c>FreedayBlazor.today()</c>) after the first render,
    /// never <see cref="DateTime.Today"/>, which on Blazor Server is the server's date.</summary>
    [Parameter] public string? Today { get; set; }

    /// <summary>The event's content in the cell, the day panel and the agenda. Default: its key. No ids inside.</summary>
    [Parameter] public RenderFragment<TEvent>? EventContent { get; set; }

    /// <summary>An event was activated; the argument is its key.</summary>
    [Parameter] public EventCallback<string> OnOpen { get; set; }

    /// <summary>A day click. Bound at the first render, it is cancelled in JS and the component opens the day panel after
    /// the handler returns, unless the handler called <see cref="FdyCalendarDayRequest.PreventDefault"/>. Unbound, the
    /// kit opens the panel itself.</summary>
    [Parameter] public EventCallback<FdyCalendarDayRequest> OnDay { get; set; }

    /// <summary>Turns rescheduling on (<c>data-fdy-calendar-move</c>): events can be dragged to another date, and each
    /// one in the day panel and the agenda gets a Move button the keyboard reaches. Only the date changes; the move
    /// reaches <see cref="OnMove"/> and changes nothing until you apply it.</summary>
    [Parameter] public bool Movable { get; set; }

    /// <summary>The veto: null allows a date, a string refuses it with that reason, shown in a pill and announced. It
    /// runs in .NET once per lift, for every date the grid shows (<see cref="HandleLift"/>), because .NET cannot answer
    /// a drag synchronously; until the answer arrives the cells show that they are being checked. Wired when the
    /// component first renders, like <see cref="OnDay"/>.</summary>
    [Parameter] public Func<TEvent, FdyCalendarDates, string?>? CanMove { get; set; }

    /// <summary>An allowed drop. Apply it with <see cref="FdyCalendarLayout.ApplyMove{T}"/> and pass the new events back:
    /// the kit then puts focus on the moved event and announces it.</summary>
    [Parameter] public EventCallback<FdyCalendarMove> OnMove { get; set; }

    /// <summary>Any other attribute lands on the root (<c>data-fdy-text-*</c>, <c>id</c>). <c>class</c> is merged with
    /// <c>fdy-calendar</c>; the attributes the component sets itself win.</summary>
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    /// <summary>What one event renders with, wherever it appears.</summary>
    private sealed record CalendarItem(TEvent Event, string Class, bool AllDay, bool Locked, string? Time, string Start, string? End);

    /// <summary>Where one event is drawn: a row in a day cell, a line in a day panel, or a line in the agenda.
    /// <see cref="InList"/>: the panel and the agenda, where a movable event carries its Move button.</summary>
    private sealed record EventPlace(string Key, string? TabIndex, int? Span, bool ContinuesBefore, bool ContinuesAfter, int? Part, int? Parts, bool InList)
    {
        public static EventPlace Cell(FdyCalendarRow row) =>
            new(row.Key!, "-1", row.Span > 1 ? row.Span : (int?)null, row.ContinuesBefore, row.ContinuesAfter, null, null, false);

        public static EventPlace Panel(string key) => new(key, null, null, false, false, null, null, true);

        public static EventPlace Agenda(FdyAgendaItem item) =>
            new(item.Key, null, null, false, false, item.Parts > 1 ? item.Part : (int?)null, item.Parts > 1 ? item.Parts : (int?)null, true);
    }

    private static readonly int[] MondayFirst = { 1, 2, 3, 4, 5, 6, 7 };
    private static readonly int[] SundayFirst = { 7, 1, 2, 3, 4, 5, 6 };

    private FdyCalendarMonth _layout = new(Array.Empty<FdyCalendarWeek>());
    private IReadOnlyList<FdyAgendaDay> _agenda = Array.Empty<FdyAgendaDay>();
    private IReadOnlyDictionary<string, CalendarItem> _items = new Dictionary<string, CalendarItem>();
    private FdyCalendarView _localView;
    private string? _browserToday;
    private int _token;
    private bool _disposed;

    private FdyCalendarView CurrentView => ViewChanged.HasDelegate ? View : _localView;

    private string ViewName => CurrentView == FdyCalendarView.Agenda ? "agenda" : "month";

    private string? TodayIso => Today ?? _browserToday;

    private IReadOnlyList<int> Weekdays => WeekStart == FdyWeekStart.Sunday ? SundayFirst : MondayFirst;

    private string RootClass => AdditionalAttributes is not null
        && AdditionalAttributes.TryGetValue("class", out object? extra) && extra?.ToString() is { Length: > 0 } text
        ? "fdy-calendar " + text
        : "fdy-calendar";

    protected override void OnInitialized() => _localView = View;

    protected override void OnParametersSet() => Recompute();

    /// <summary>Lay out the month (and the agenda in Agenda view) from the current parameters. A bad event, month,
    /// MaxPerDay or Today throws from FdyCalendarLayout, as the raw render does; an unknown level throws here.</summary>
    private void Recompute()
    {
        List<FdyCalendarEntry> entries = new(Events.Count);
        foreach (TEvent ev in Events)
        {
            string start = StartOf(ev);
            bool allDay = AllDayOf is null ? start is not null && !start.Contains('T') : AllDayOf(ev);
            entries.Add(new FdyCalendarEntry(EventKey(ev), start!, EndOf?.Invoke(ev), allDay));
        }
        FdyCalendarMonth layout = FdyCalendarLayout.LayoutMonth(entries, Month, WeekStart, MaxPerDay, TodayIso);
        IReadOnlyList<FdyAgendaDay> agenda = CurrentView == FdyCalendarView.Agenda
            ? FdyCalendarLayout.AgendaDays(entries, Month + "-01", LastOfMonth(Month))
            : Array.Empty<FdyAgendaDay>();
        Dictionary<string, CalendarItem> items = new(StringComparer.Ordinal);
        for (int i = 0; i < Events.Count; i++)
        {
            FdyCalendarEntry entry = entries[i];
            FdyCalendarLevel? level = LevelOf?.Invoke(Events[i]);
            if (level is { } known && !Enum.IsDefined(known))
            {
                throw new ArgumentException(
                    $"FdyCalendar: event \"{entry.Key}\" has level {(int)known}; use Success, Warning, Danger, Info or null.", nameof(LevelOf));
            }
            items[entry.Key] = new CalendarItem(Events[i], ClassOf(level), entry.AllDay, LockedOf?.Invoke(Events[i]) ?? false,
                entry.AllDay ? null : entry.Start[11..16], entry.Start, entry.End);
        }
        _layout = layout;
        _agenda = agenda;
        _items = items;
    }

    private static string ClassOf(FdyCalendarLevel? level) => level is { } known
        ? "fdy-calendar__event fdy-calendar__event--" + known.ToString().ToLowerInvariant()
        : "fdy-calendar__event";

    /// <summary>The last date of a <c>YYYY-MM</c> month the layout has already accepted.</summary>
    private static string LastOfMonth(string month)
    {
        int year = int.Parse(month[..4], NumberStyles.None, CultureInfo.InvariantCulture);
        int m = int.Parse(month[5..7], NumberStyles.None, CultureInfo.InvariantCulture);
        return new DateOnly(year, m, DateTime.DaysInMonth(year, m)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    }

    private static int DayOfMonth(string iso) => int.Parse(iso[8..], NumberStyles.None, CultureInfo.InvariantCulture);

    private static string SpacerKey(int lane) => "\0spacer" + lane.ToString(CultureInfo.InvariantCulture);

    private CalendarItem Item(string key) => _items[key];

    private RenderFragment Content(string key) => EventContent is null
        ? builder => builder.AddContent(0, key)
        : EventContent(_items[key].Event);

    protected override async ValueTask OnHydratedAsync()
    {
        string? day = OnDay.HasDelegate ? nameof(HandleDay) : null;
        /* Movable adds move, and lift when CanMove is set (.NET answers the veto once per lift). A calendar that is not
           movable hands the bridge exactly the 3.37.0 methods. */
        object methods = Movable
            ? new { navigate = nameof(HandleNavigate), open = nameof(HandleOpen), day, lift = CanMove is null ? null : nameof(HandleLift), move = nameof(HandleMove) }
            : new { navigate = nameof(HandleNavigate), open = nameof(HandleOpen), day };
        int token = await JS.InvokeAsync<int>("FreedayBlazor.calendarOn", Root, Self, methods);
        if (_disposed)
        {
            // Disposed while subscribing: release it, unless the circuit/runtime is already gone (as in the base class).
            try { await JS.InvokeVoidAsync("FreedayBlazor.off", token); }
            catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
            return;
        }
        _token = token;
        if (Today is not null) return;
        /* "Today" is the browser's date (spec §3): on Blazor Server, DateTime.Today is the server's. */
        _browserToday = await JS.InvokeAsync<string>("FreedayBlazor.today");
        if (_disposed) return;
        Recompute();
        StateHasChanged();
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    /// <summary>Called from JS with the cancelled navigation; raises <see cref="ViewChanged"/> and <see cref="MonthChanged"/>
    /// for whatever changed. An unbound view is switched here.</summary>
    /// <exception cref="ArgumentException">The view is neither month nor agenda.</exception>
    [JSInvokable]
    public async Task HandleNavigate(FdyCalendarNavigate detail)
    {
        FdyCalendarView asked = detail.View switch
        {
            "month" => FdyCalendarView.Month,
            "agenda" => FdyCalendarView.Agenda,
            _ => throw new ArgumentException($"FdyCalendar: fdy-calendar-navigate asked for the view \"{detail.View}\"; expected month or agenda.", nameof(detail)),
        };
        if (asked != CurrentView)
        {
            if (ViewChanged.HasDelegate)
            {
                await ViewChanged.InvokeAsync(asked);
            }
            else
            {
                _localView = asked;
                Recompute();
                await InvokeAsync(StateHasChanged);
            }
        }
        if (detail.Month != Month) await MonthChanged.InvokeAsync(detail.Month);
    }

    /// <summary>Called from JS when an event is activated; raises <see cref="OnOpen"/> with its key.</summary>
    [JSInvokable]
    public Task HandleOpen(FdyCalendarOpen detail) => OnOpen.InvokeAsync(detail.Key);

    /// <summary>Called from JS with a cancelled day click (only when <see cref="OnDay"/> is bound); opens the day panel
    /// after the handler, unless it called PreventDefault.</summary>
    [JSInvokable]
    public async Task HandleDay(FdyCalendarDayClick detail)
    {
        FdyCalendarDayRequest request = new(detail.Date);
        await OnDay.InvokeAsync(request);
        if (!request.DefaultPrevented) await JS.InvokeAsync<bool>("FreedayCalendar.openDay", Root, detail.Date);
    }

    /// <summary>Called from JS on <c>fdy-calendar-lift</c> (wired only when <see cref="CanMove"/> is set): runs CanMove for
    /// every target and returns the refused dates with their reasons. The bridge hands this answer to the kit's
    /// <c>wait</c>, so a refused date shows closed while the gesture is on.</summary>
    /// <exception cref="ArgumentException">No event has the lifted key (the events changed under the gesture); the kit
    /// then cancels the gesture and reports this error.</exception>
    [JSInvokable]
    public IReadOnlyDictionary<string, string> HandleLift(FdyCalendarLift lift)
    {
        Dictionary<string, string> refused = new(StringComparer.Ordinal);
        if (CanMove is null) return refused;
        if (!_items.TryGetValue(lift.Key, out CalendarItem? item))
        {
            throw new ArgumentException($"FdyCalendar: fdy-calendar-lift names the key \"{lift.Key}\", which no event has.", nameof(lift));
        }
        foreach (FdyCalendarTarget target in lift.Targets)
        {
            string? reason = CanMove(item.Event, target.To);
            if (reason is not null) refused[target.Date] = reason;
        }
        return refused;
    }

    /// <summary>Called from JS on an allowed drop; raises <see cref="OnMove"/>. The bridge never cancels the event.</summary>
    [JSInvokable]
    public Task HandleMove(FdyCalendarMove move) => OnMove.InvokeAsync(move);
}
