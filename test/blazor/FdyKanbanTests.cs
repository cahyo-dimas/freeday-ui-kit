using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyKanbanTests : BunitContext
{
    private sealed record Card(string Id, string Col, string Title);

    private sealed class CapturingProvider : ILoggerProvider
    {
        public List<string> Messages { get; } = new();
        public ILogger CreateLogger(string categoryName) => new Capture(Messages);
        public void Dispose() { }
        private sealed class Capture : ILogger
        {
            private readonly List<string> _sink;
            public Capture(List<string> sink) { _sink = sink; }
            public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
            public bool IsEnabled(LogLevel logLevel) => true;
            public void Log<TState>(LogLevel level, EventId id, TState state, Exception? ex, Func<TState, Exception?, string> fmt)
                => _sink.Add(fmt(state, ex));
        }
    }

    private readonly CapturingProvider _logs = new();

    private static readonly IReadOnlyList<FdyKanbanColumn> Cols = new List<FdyKanbanColumn>
    {
        new("antre", "Antre", null, false), new("selesai", "Selesai", 3, true),
    };

    public FdyKanbanTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.boardOn", _ => true).SetResult(7);
        Services.AddLogging(b => b.ClearProviders().AddProvider(_logs));
    }

    private IRenderedComponent<FdyKanban<Card>> Board(IReadOnlyList<Card> cards, IReadOnlyList<FdyKanbanColumn>? cols = null,
        Action<ComponentParameterCollectionBuilder<FdyKanban<Card>>>? more = null)
        => Render<FdyKanban<Card>>(p =>
        {
            p.Add(c => c.Columns, cols ?? Cols).Add(c => c.Cards, cards)
             .Add(c => c.CardKey, c => c.Id).Add(c => c.ColumnOf, c => c.Col).Add(c => c.Label, c => c.Title)
             .Add(c => c.AriaLabel, "Perawatan");
            more?.Invoke(p);
        });

    private static readonly List<Card> Three = new() { new("a", "antre", "A"), new("b", "selesai", "B"), new("c", "antre", "C") };

    [Fact]
    public void Renders_columns_cards_in_order_template_transitions_and_add_regions()
    {
        var map = new Dictionary<string, IReadOnlyList<string>> { ["antre"] = new[] { "selesai" } };
        var cut = Board(Three, null, p => p
            .Add(c => c.Transitions, map).Add(c => c.Addable, true)
            .Add(c => c.CardTemplate, (RenderFragment<Card>)(c => b => b.AddMarkupContent(0, "<i class=\"t\">" + c.Id + "</i>"))));
        Assert.Equal(2, cut.FindAll(".fdy-board__col").Count);
        var antre = cut.FindAll(".fdy-board__cell")[0];
        Assert.Equal(new[] { "a", "c" }, antre.QuerySelectorAll(".fdy-board__card").Select(e => e.GetAttribute("data-key")));
        Assert.Equal(new[] { "b" }, cut.FindAll(".fdy-board__cell")[1].QuerySelectorAll(".fdy-board__card").Select(e => e.GetAttribute("data-key")));
        Assert.Equal(3, cut.FindAll(".fdy-board__card .t").Count);
        Assert.Equal(JsonSerializer.Serialize(map), cut.Find(".fdy-board").GetAttribute("data-transitions"));
        Assert.Equal(2, cut.FindAll(".fdy-board__add").Count);
        Assert.Equal("group", cut.Find(".fdy-board").GetAttribute("role"));
        Assert.Equal("Perawatan", cut.Find(".fdy-board").GetAttribute("aria-label"));
        Assert.StartsWith("fdy-kanban-", cut.Find(".fdy-board").GetAttribute("data-fdy-board"));
    }

    [Fact]
    public void Omits_add_regions_and_transitions_by_default()
    {
        var cut = Board(Three);
        Assert.Equal(2, cut.FindAll(".fdy-board__col").Count);
        Assert.Empty(cut.FindAll(".fdy-board__add"));
        Assert.Null(cut.Find(".fdy-board").GetAttribute("data-transitions"));
    }

    [Fact]
    public void Unmatched_attributes_land_on_the_root()
    {
        var cut = Board(Three, null, p => p.AddUnmatched("data-fdy-text-add", "Tambah"));
        Assert.Equal("Tambah", cut.Find(".fdy-board").GetAttribute("data-fdy-text-add"));
    }

    [Fact]
    public void Bad_records_are_not_rendered_and_logged_once_across_rerenders()
    {
        var cards = new List<Card> { new("a", "antre", "A"), new("a", "antre", "dup"), new("x", "nowhere", "X") };
        var cut = Board(cards);
        cut.Render(p => p.Add(c => c.Cards, cards));
        cut.Render(p => p.Add(c => c.Cards, cards));
        Assert.Single(cut.FindAll(".fdy-board__card"));
        Assert.Equal(1, _logs.Messages.Count(m => m.Contains("share the key a")));
        Assert.Equal(1, _logs.Messages.Count(m => m.Contains("card x is in column nowhere")));
        Assert.Equal(2, _logs.Messages.Count);
    }

    [Fact]
    public async Task Handlers_raise_the_callbacks_with_the_same_record()
    {
        FdyBoardMove? move = null; FdyBoardOpen? open = null; FdyBoardAdd? add = null;
        var cut = Board(Three, null, p => p
            .Add(c => c.OnMove, EventCallback.Factory.Create<FdyBoardMove>(this, m => move = m))
            .Add(c => c.OnOpen, EventCallback.Factory.Create<FdyBoardOpen>(this, o => open = o))
            .Add(c => c.OnAdd, EventCallback.Factory.Create<FdyBoardAdd>(this, a => add = a)));
        var m0 = new FdyBoardMove("a", new("antre", null, 0), new("selesai", null, 1), new[] { "b", "a" }, new[] { "c" });
        var o0 = new FdyBoardOpen("a", "antre", null);
        var a0 = new FdyBoardAdd("antre", null, "Baru");
        await cut.InvokeAsync(async () =>
        {
            await cut.Instance.HandleMove(m0); await cut.Instance.HandleOpen(o0); await cut.Instance.HandleAdd(a0);
        });
        Assert.Same(m0, move); Assert.Same(o0, open); Assert.Same(a0, add);
    }

    [Fact]
    public void Rehydrates_after_a_parameter_change_that_adds_a_column()
    {
        var cut = Board(Three);
        int before = JSInterop.Invocations["FreedayBlazor.initAll"].Count();
        var more = Cols.Append(new FdyKanbanColumn("arsip", "Arsip", null, false)).ToList();
        cut.Render(p => p.Add(c => c.Columns, more));
        Assert.Equal(3, cut.FindAll(".fdy-board__col").Count);
        Assert.Equal(before + 1, JSInterop.Invocations["FreedayBlazor.initAll"].Count());
    }

    [Fact]
    public async Task Unsubscribes_the_board_token_on_dispose()
    {
        var cut = Board(Three);
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 7));
    }

    [Fact]
    public void A_caller_class_is_merged_and_never_replaces_the_component_attributes()
    {
        var cut = Board(Three, null, p => p
            .AddUnmatched("class", "wide").AddUnmatched("aria-label", "Dari luar")
            .AddUnmatched("role", "region").AddUnmatched("data-fdy-board", "x").AddUnmatched("data-fdy-text-add", "Tambah"));
        var root = cut.Find(".fdy-board");
        Assert.Contains("wide", root.ClassList);
        Assert.Equal("Perawatan", root.GetAttribute("aria-label"));
        Assert.Equal("group", root.GetAttribute("role"));
        Assert.StartsWith("fdy-kanban-", root.GetAttribute("data-fdy-board"));
        Assert.Equal("Tambah", root.GetAttribute("data-fdy-text-add"));
    }

    [Fact]
    public void Duplicate_column_keys_throw_naming_the_key()
    {
        var cols = new List<FdyKanbanColumn> { new("antre", "Antre", null, false), new("antre", "Lagi", null, false) };
        var ex = Assert.ThrowsAny<ArgumentException>(() => Board(Three, cols));
        Assert.Contains("\"antre\"", ex.Message);
        Assert.Contains("FdyKanban", ex.Message);
    }
}

/// <summary>Swimlanes and collapsible columns: the DOM must match the Vue and React wrappers.</summary>
public class FdyKanbanLaneTests : BunitContext
{
    private sealed record LCard(string Id, string Col, string Title, string? Lane);

    private sealed class CapturingProvider : ILoggerProvider
    {
        public List<string> Messages { get; } = new();
        public ILogger CreateLogger(string categoryName) => new Capture(Messages);
        public void Dispose() { }
        private sealed class Capture : ILogger
        {
            private readonly List<string> _sink;
            public Capture(List<string> sink) { _sink = sink; }
            public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
            public bool IsEnabled(LogLevel logLevel) => true;
            public void Log<TState>(LogLevel level, EventId id, TState state, Exception? ex, Func<TState, Exception?, string> fmt)
                => _sink.Add(fmt(state, ex));
        }
    }

    private readonly CapturingProvider _logs = new();

    private static readonly IReadOnlyList<FdyKanbanColumn> Cols = new List<FdyKanbanColumn>
    {
        new("antre", "Antre", null, false), new("selesai", "Selesai", null, false),
    };

    private static readonly IReadOnlyList<FdyKanbanLane> Lanes = new List<FdyKanbanLane> { new("t1", "Tim 1"), new("t2", "Tim 2") };

    private static readonly List<LCard> Cards = new()
    {
        new("a", "antre", "A", "t1"), new("b", "selesai", "B", "t2"), new("c", "antre", "C", null),
    };

    public FdyKanbanLaneTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.boardOn", _ => true).SetResult(7);
        Services.AddLogging(b => b.ClearProviders().AddProvider(_logs));
    }

    private IRenderedComponent<FdyKanban<LCard>> Board(IReadOnlyList<LCard> cards,
        Action<ComponentParameterCollectionBuilder<FdyKanban<LCard>>>? more = null)
        => Render<FdyKanban<LCard>>(p =>
        {
            p.Add(c => c.Columns, Cols).Add(c => c.Cards, cards)
             .Add(c => c.CardKey, c => c.Id).Add(c => c.ColumnOf, c => c.Col).Add(c => c.Label, c => c.Title)
             .Add(c => c.AriaLabel, "Perawatan");
            more?.Invoke(p);
        });

    private static string Key(string column, string? lane) => JsonSerializer.Serialize(new string?[] { column, lane });

    [Fact]
    public void Lanes_render_the_lane_grid_with_cell_keys_and_no_cell_label()
    {
        var cut = Board(Cards, p => p.Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane).Add(c => c.Addable, true));
        var root = cut.Find(".fdy-board");
        Assert.Contains("fdy-board--lanes", root.ClassList);
        Assert.Null(root.GetAttribute("data-lane-locked"));
        Assert.Single(cut.FindAll(".fdy-board__lane-picker"));
        Assert.Single(cut.FindAll(".fdy-board__heads > .fdy-board__corner"));
        Assert.Equal(new[] { "antre", "selesai" }, cut.FindAll(".fdy-board__heads > .fdy-board__head").Select(e => e.GetAttribute("data-column")));
        Assert.Empty(cut.FindAll(".fdy-board__col"));
        // Unassigned row first (card c has no lane), then the two named lanes.
        var rows = cut.FindAll(".fdy-board__lane");
        Assert.Equal(3, rows.Count);
        Assert.Contains("fdy-board__lane--unassigned", rows[0].ClassList);
        Assert.Null(rows[0].GetAttribute("data-lane"));
        Assert.Null(rows[0].GetAttribute("data-label"));
        Assert.Equal("", rows[0].QuerySelector(".fdy-board__lane-head .fdy-board__title")!.TextContent);
        Assert.Equal("t1", rows[1].GetAttribute("data-lane"));
        Assert.Equal("Tim 1", rows[1].GetAttribute("data-label"));
        Assert.Equal("Tim 1", rows[1].QuerySelector(".fdy-board__lane-head .fdy-board__title")!.TextContent);
        Assert.Single(rows[1].QuerySelectorAll(".fdy-board__lane-head .fdy-board__lane-count"));
        var slots = rows[1].QuerySelectorAll(".fdy-board__slot");
        Assert.Equal(new[] { "antre", "selesai" }, slots.Select(e => e.GetAttribute("data-column")));
        var cell = slots[0].QuerySelector(".fdy-board__cell")!;
        Assert.Equal(Key("antre", "t1"), cell.GetAttribute("data-key"));
        Assert.Equal("antre", cell.GetAttribute("data-column"));
        Assert.Equal("t1", cell.GetAttribute("data-lane"));
        Assert.Null(cell.GetAttribute("data-label"));
        Assert.Equal(new[] { "a" }, cell.QuerySelectorAll(".fdy-board__card").Select(e => e.GetAttribute("data-key")));
        var add = slots[0].QuerySelector(".fdy-board__add")!;
        Assert.Equal("antre", add.GetAttribute("data-column"));
        Assert.Equal("t1", add.GetAttribute("data-lane"));
        var unassigned = rows[0].QuerySelector(".fdy-board__cell")!;
        Assert.Equal(Key("antre", null), unassigned.GetAttribute("data-key"));
        Assert.Null(unassigned.GetAttribute("data-lane"));
        Assert.Equal(new[] { "c" }, unassigned.QuerySelectorAll(".fdy-board__card").Select(e => e.GetAttribute("data-key")));
        Assert.Equal(6, cut.FindAll(".fdy-board__add").Count);
    }

    [Fact]
    public void Unassigned_row_shows_only_when_a_card_needs_it_or_ShowUnassigned_is_set()
    {
        var assigned = new List<LCard> { new("a", "antre", "A", "t1") };
        var none = Board(assigned, p => p.Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane));
        Assert.Equal(2, none.FindAll(".fdy-board__lane").Count);
        Assert.Empty(none.FindAll(".fdy-board__lane--unassigned"));
        var forced = Board(assigned, p => p.Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane).Add(c => c.ShowUnassigned, true));
        Assert.Equal(3, forced.FindAll(".fdy-board__lane").Count);
        Assert.Single(forced.FindAll(".fdy-board__lane--unassigned"));
    }

    [Fact]
    public void LaneLocked_marks_the_root_only_with_lanes()
    {
        var locked = Board(Cards, p => p.Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane).Add(c => c.LaneLocked, true));
        Assert.Equal("", locked.Find(".fdy-board").GetAttribute("data-lane-locked"));
        var plain = Board(Cards, p => p.Add(c => c.LaneLocked, true));
        Assert.Null(plain.Find(".fdy-board").GetAttribute("data-lane-locked"));
        Assert.DoesNotContain("fdy-board--lanes", plain.Find(".fdy-board").ClassList);
        Assert.Empty(plain.FindAll(".fdy-board__heads, .fdy-board__lane, .fdy-board__lane-picker"));
        Assert.Equal(2, plain.FindAll(".fdy-board__col").Count);
        Assert.Equal("antre", plain.FindAll(".fdy-board__cell")[0].GetAttribute("data-key"));
    }

    [Fact]
    public void Duplicate_lane_keys_throw_naming_the_key()
    {
        var lanes = new List<FdyKanbanLane> { new("t1", "Tim 1"), new("t1", "Lagi") };
        var ex = Assert.ThrowsAny<ArgumentException>(() => Board(Cards, p => p.Add(c => c.Lanes, lanes).Add(c => c.LaneOf, c => c.Lane)));
        Assert.Contains("two lanes share the key \"t1\"", ex.Message);
        Assert.Equal("Lanes", ex.ParamName);
    }

    [Fact]
    public void A_card_in_an_unknown_lane_is_not_shown_and_logged_once()
    {
        var cards = new List<LCard> { new("a", "antre", "A", "t1"), new("x", "antre", "X", "nowhere") };
        var cut = Board(cards, p => p.Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane));
        cut.Render(p => p.Add(c => c.Cards, cards));
        cut.Render(p => p.Add(c => c.Cards, cards));
        Assert.Equal(new[] { "a" }, cut.FindAll(".fdy-board__card").Select(e => e.GetAttribute("data-key")));
        Assert.Equal(1, _logs.Messages.Count(m => m.Contains("card x is in lane nowhere, which is not in Lanes; it is not shown")));
        Assert.Single(_logs.Messages);
    }

    [Fact]
    public void Collapsible_renders_a_collapse_region_in_each_header_and_is_absent_otherwise()
    {
        var on = Board(Cards, p => p.Add(c => c.Collapsible, true));
        Assert.Equal(2, on.FindAll(".fdy-board__head > .fdy-board__collapse").Count);
        var lanes = Board(Cards, p => p.Add(c => c.Collapsible, true).Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane));
        Assert.Equal(2, lanes.FindAll(".fdy-board__heads .fdy-board__collapse").Count);
        var off = Board(Cards);
        Assert.Empty(off.FindAll(".fdy-board__collapse"));
        Assert.Empty(off.FindAll("[data-collapsed]"));
    }

    [Fact]
    public void Collapsed_marks_header_slot_cell_and_add_in_lane_and_plain_boards()
    {
        var collapsed = new List<string> { "antre" };
        var lanes = Board(Cards, p => p.Add(c => c.Lanes, Lanes).Add(c => c.LaneOf, c => c.Lane).Add(c => c.Addable, true)
            .Add(c => c.Collapsible, true).Add(c => c.Collapsed, collapsed));
        Assert.Single(lanes.FindAll(".fdy-board__head[data-collapsed]"));
        Assert.Equal("antre", lanes.Find(".fdy-board__head[data-collapsed]").GetAttribute("data-column"));
        Assert.Equal(3, lanes.FindAll(".fdy-board__slot[data-collapsed]").Count);
        Assert.Equal(3, lanes.FindAll(".fdy-board__cell[data-collapsed]").Count);
        Assert.Equal(3, lanes.FindAll(".fdy-board__add[data-collapsed]").Count);
        Assert.All(lanes.FindAll("[data-collapsed]"), e => Assert.Equal("", e.GetAttribute("data-collapsed")));
        Assert.All(lanes.FindAll("[data-collapsed]").Where(e => e.GetAttribute("data-column") is not null),
            e => Assert.Equal("antre", e.GetAttribute("data-column")));

        var plain = Board(Cards, p => p.Add(c => c.Addable, true).Add(c => c.Collapsible, true).Add(c => c.Collapsed, collapsed));
        Assert.Single(plain.FindAll(".fdy-board__head[data-collapsed]"));
        Assert.Single(plain.FindAll(".fdy-board__cell[data-collapsed]"));
        Assert.Single(plain.FindAll(".fdy-board__add[data-collapsed]"));
    }

    [Fact]
    public async Task Uncontrolled_HandleCollapse_collapses_locally_and_reports_the_next_list()
    {
        IReadOnlyList<string>? reported = null;
        var cut = Board(Cards, p => p.Add(c => c.Collapsible, true)
            .Add(c => c.CollapsedChanged, EventCallback.Factory.Create<IReadOnlyList<string>>(this, l => reported = l)));
        Assert.Empty(cut.FindAll(".fdy-board__head[data-collapsed]"));
        await cut.InvokeAsync(() => cut.Instance.HandleCollapse(new FdyBoardCollapse("antre", true)));
        Assert.Equal(new[] { "antre" }, reported);
        Assert.Equal("antre", cut.Find(".fdy-board__head[data-collapsed]").GetAttribute("data-column"));
        await cut.InvokeAsync(() => cut.Instance.HandleCollapse(new FdyBoardCollapse("selesai", true)));
        Assert.Equal(new[] { "antre", "selesai" }, reported);
        await cut.InvokeAsync(() => cut.Instance.HandleCollapse(new FdyBoardCollapse("antre", false)));
        Assert.Equal(new[] { "selesai" }, reported);
        Assert.Equal("selesai", cut.Find(".fdy-board__head[data-collapsed]").GetAttribute("data-column"));
    }

    [Fact]
    public async Task Uncontrolled_HandleCollapse_works_without_a_bound_callback()
    {
        var cut = Board(Cards, p => p.Add(c => c.Collapsible, true));
        await cut.InvokeAsync(() => cut.Instance.HandleCollapse(new FdyBoardCollapse("antre", true)));
        Assert.Single(cut.FindAll(".fdy-board__head[data-collapsed]"));
    }

    [Fact]
    public async Task Controlled_HandleCollapse_reports_without_changing_local_state_until_the_parent_does()
    {
        var reports = new List<IReadOnlyList<string>>();
        // The parent binds Collapsed one-way and ignores every change: it refuses them all.
        var cut = Board(Cards, p => p.Add(c => c.Collapsible, true).Add(c => c.Collapsed, new List<string>())
            .Add(c => c.CollapsedChanged, EventCallback.Factory.Create<IReadOnlyList<string>>(this, l => reports.Add(l))));
        await cut.InvokeAsync(() => cut.Instance.HandleCollapse(new FdyBoardCollapse("antre", true)));
        Assert.Equal(new[] { "antre" }, reports[0]);
        Assert.Empty(cut.FindAll(".fdy-board__head[data-collapsed]"));
        // A second request is computed from the parent's value, not from the refused one.
        await cut.InvokeAsync(() => cut.Instance.HandleCollapse(new FdyBoardCollapse("selesai", true)));
        Assert.Equal(new[] { "selesai" }, reports[1]);
        Assert.Empty(cut.FindAll(".fdy-board__head[data-collapsed]"));
        // The DOM follows only when the parent passes a new value.
        cut.Render(p => p.Add(c => c.Collapsed, new List<string> { "selesai" }));
        Assert.Equal("selesai", cut.Find(".fdy-board__head[data-collapsed]").GetAttribute("data-column"));
    }

    [Fact]
    public void Subscribes_with_the_collapse_handler()
    {
        Board(Cards, p => p.Add(c => c.Collapsible, true));
        var args = JSInterop.Invocations["FreedayBlazor.boardOn"].Single().Arguments;
        Assert.Contains("HandleCollapse", JsonSerializer.Serialize(args[2]));
    }
}

/// <summary>A boardOn that resolves AFTER the component was disposed must not leak its subscription.</summary>
public class FdyKanbanDisposeTests : BunitContext
{
    private sealed record Card(string Id, string Col);

    [Fact]
    public async Task A_token_that_arrives_after_dispose_is_released()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        var pending = JSInterop.Setup<int>("FreedayBlazor.boardOn", _ => true);
        var cut = Render<FdyKanban<Card>>(p => p
            .Add(c => c.Columns, new List<FdyKanbanColumn> { new("a", "A", null, false) })
            .Add(c => c.Cards, new List<Card> { new("1", "a") })
            .Add(c => c.CardKey, c => c.Id).Add(c => c.ColumnOf, c => c.Col).Add(c => c.Label, c => c.Id)
            .Add(c => c.AriaLabel, "x"));
        await cut.Instance.DisposeAsync();
        Assert.Empty(JSInterop.Invocations["FreedayBlazor.off"]);
        await cut.InvokeAsync(() => pending.SetResult(9));
        // The release runs as a continuation on the renderer's dispatcher, so wait for it rather than
        // for a fixed time: a 50 ms pause lost that race once on a slow CI runner.
        cut.WaitForAssertion(() => Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 9)));
    }

    /// <summary>The late release runs after dispose, when the circuit may already be gone: like the
    /// base class's own teardown, a JSDisconnectedException there is not an error.</summary>
    [Fact]
    public async Task A_late_release_that_finds_the_runtime_gone_throws_nothing()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        var pending = JSInterop.Setup<int>("FreedayBlazor.boardOn", _ => true);
        JSInterop.SetupVoid("FreedayBlazor.off", _ => true).SetException(new Microsoft.JSInterop.JSDisconnectedException("circuit gone"));
        var cut = Render<FdyKanban<Card>>(p => p
            .Add(c => c.Columns, new List<FdyKanbanColumn> { new("a", "A", null, false) })
            .Add(c => c.Cards, new List<Card> { new("1", "a") })
            .Add(c => c.CardKey, c => c.Id).Add(c => c.ColumnOf, c => c.Col).Add(c => c.Label, c => c.Id)
            .Add(c => c.AriaLabel, "x"));
        await cut.Instance.DisposeAsync();
        await cut.InvokeAsync(() => pending.SetResult(9));
        cut.WaitForAssertion(() => Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 9)));
        // The dispatcher runs one item at a time, so an empty item queued now finishes only after the
        // continuation that called off has caught (or failed to catch) its exception.
        await cut.InvokeAsync(() => { });
        Assert.False(Renderer.UnhandledException.IsCompleted, Renderer.UnhandledException.IsCompleted ? Renderer.UnhandledException.Result.ToString() : "");
    }
}
