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
        await Task.Delay(50);
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 9));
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
        await Task.Delay(50);
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 9));
        Assert.False(Renderer.UnhandledException.IsCompleted, Renderer.UnhandledException.IsCompleted ? Renderer.UnhandledException.Result.ToString() : "");
    }
}
