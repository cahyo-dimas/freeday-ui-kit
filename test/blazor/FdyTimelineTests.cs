using Bunit;
using Bunit.JSInterop;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyTimeline: the feed markup from FdyTimelineLayout, templates, @bind-Selected, the callbacks the bridge
/// invokes, and the parameter errors.</summary>
public class FdyTimelineTests : BunitContext
{
    private static readonly IReadOnlyList<FdyTimelineEvent> Page1 = new FdyTimelineEvent[]
    {
        new("p1", "2026-12-15T09:12", "payment", "Payment received") { Text = "INV-1042 by bank transfer.", Level = FdyTimelineLevel.Success },
        new("s1", "2026-12-15T08:30", "status", "Order shipped"),
        new("n1", "2026-12-14T16:05", "note", "Note added") { Text = "Customer asked for a call." },
        new("s2", "2026-12-14T10:00", "status", "Order packed") { Level = FdyTimelineLevel.Muted },
        new("p0", "2026-12-10T13:45", "payment", "Deposit received") { Level = FdyTimelineLevel.Success },
    };

    private static readonly IReadOnlyList<FdyTimelineType> AllTypes = new FdyTimelineType[]
    {
        new("payment", "Payment"), new("status", "Status"), new("note", "Note"),
    };

    public FdyTimelineTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.timelineOn", _ => true).SetResult(7);
    }

    private IRenderedComponent<FdyTimeline<FdyTimelineEvent>> Feed(Action<ComponentParameterCollectionBuilder<FdyTimeline<FdyTimelineEvent>>> more)
        => Render<FdyTimeline<FdyTimelineEvent>>(p =>
        {
            p.Add(c => c.Events, Page1);
            more(p);
        });

    private static IEnumerable<string?> Pressed(IRenderedComponent<FdyTimeline<FdyTimelineEvent>> cut) =>
        cut.FindAll(".fdy-chip--filter").Select(c => c.GetAttribute("aria-pressed"));

    [Fact]
    public void Draws_days_newest_first_with_every_kit_element_empty()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.Today, "2026-12-15"));
        Assert.Equal(new[] { "2026-12-15", "2026-12-14", "2026-12-10" }, cut.FindAll(".fdy-timeline-feed__day").Select(d => d.GetAttribute("data-date")));
        Assert.All(cut.FindAll(".fdy-timeline-feed__day"), d => Assert.False(d.HasAttribute("aria-labelledby")));
        Assert.All(cut.FindAll(".fdy-timeline-feed__date"), h => { Assert.Equal("H3", h.TagName); Assert.Equal("", h.TextContent); });
        Assert.Equal(new[] { "p1", "s1", "n1", "s2", "p0" }, cut.FindAll(".fdy-timeline__item").Select(i => i.GetAttribute("data-key")));
        Assert.Equal("fdy-timeline__item fdy-timeline__item--success", cut.Find("[data-key='p1']").ClassName);
        Assert.Equal("fdy-timeline__item", cut.Find("[data-key='s1']").ClassName);
        Assert.Equal("2026-12-15T09:12", cut.Find("[data-key='p1'] time").GetAttribute("datetime"));
        Assert.Equal("", cut.Find("[data-key='p1'] time").TextContent);
        Assert.Equal("Payment received", cut.Find("[data-key='p1'] .fdy-timeline__title").TextContent);
        Assert.Equal("INV-1042 by bank transfer.", cut.Find("[data-key='p1'] .fdy-timeline__text").TextContent);
        Assert.Empty(cut.FindAll("[data-key='s1'] .fdy-timeline__text"));
        Assert.Equal(new[] { "true", "true", "true" }, Pressed(cut));
        var root = cut.Find("[data-fdy-timeline]");
        Assert.Equal("local", root.GetAttribute("data-filter"));
        Assert.Equal("3", root.GetAttribute("data-heading-level"));
        Assert.Equal("2026-12-15", root.GetAttribute("data-today"));
        Assert.False(root.HasAttribute("data-has-more"));
        Assert.True(cut.Find(".fdy-timeline-feed__load").HasAttribute("hidden"));
        Assert.True(cut.Find(".fdy-timeline-feed__empty").HasAttribute("hidden"));
    }

    [Fact]
    public void Templates_replace_the_item_and_fill_the_details()
    {
        var cut = Feed(p => p.Add(c => c.HeadingLevel, 2)
            .Add(c => c.ItemTemplate, ev => $"<strong class=\"own\">{ev.Title}</strong>")
            .Add(c => c.DetailsTemplate, ev => $"<p class=\"detail\">Ref {ev.Key}</p>")
            .Add(c => c.HasDetails, ev => ev.Type == "payment"));
        Assert.Equal("H2", cut.Find(".fdy-timeline-feed__date").TagName);
        Assert.Equal("Payment received", cut.Find("[data-key='p1'] strong.own").TextContent);
        Assert.Empty(cut.FindAll(".fdy-timeline__title"));
        Assert.Equal(new[] { "p1", "p0" }, cut.FindAll(".fdy-timeline__details").Select(d => d.ParentElement!.GetAttribute("data-key")));
        Assert.Equal("", cut.Find("[data-key='p1'] .fdy-timeline__summary").TextContent);
        Assert.Equal("Ref p1", cut.Find("[data-key='p1'] .detail").TextContent);
    }

    [Fact]
    public async Task A_bound_selection_is_raised_and_the_parent_owns_it()
    {
        IReadOnlyList<string>? raised = null;
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.Selected, new[] { "payment" })
            .Add(c => c.SelectedChanged, (IReadOnlyList<string> v) => raised = v));
        Assert.Equal(new[] { "true", "false", "false" }, Pressed(cut));
        await cut.InvokeAsync(() => cut.Instance.HandleApplied(new FdyTimelineFilterApplied(new[] { "note" })));
        Assert.Equal(new[] { "note" }, raised);
        Assert.Equal(new[] { "true", "false", "false" }, Pressed(cut));
    }

    [Fact]
    public async Task An_unbound_selection_is_kept_by_the_component()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        await cut.InvokeAsync(() => cut.Instance.HandleApplied(new FdyTimelineFilterApplied(new[] { "status" })));
        Assert.Equal(new[] { "false", "true", "false" }, Pressed(cut));
    }

    [Fact]
    public async Task An_unbound_selection_narrows_when_types_shrink()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        await cut.InvokeAsync(() => cut.Instance.HandleApplied(new FdyTimelineFilterApplied(new[] { "payment", "note" })));
        cut.Render(p => p
            .Add(c => c.Events, Page1.Where(e => e.Type != "note").ToList())
            .Add(c => c.Types, AllTypes.Where(t => t.Value != "note").ToList()));
        Assert.Equal(new[] { "true", "false" }, Pressed(cut));
    }

    [Fact]
    public async Task HandleLoadMore_runs_LoadMore_and_timelineOn_learns_which_callbacks_exist()
    {
        int loads = 0;
        var cut = Feed(p => p.Add(c => c.HasMore, true).Add(c => c.LoadMore, () => { loads++; }));
        await cut.InvokeAsync(() => cut.Instance.HandleLoadMore());
        Assert.Equal(1, loads);
        Assert.Equal("true", cut.Find("[data-fdy-timeline]").GetAttribute("data-has-more"));
        var args = JSInterop.Invocations["FreedayBlazor.timelineOn"].Single().Arguments;
        Assert.True((bool)args[2]!);
        Assert.False((bool)args[3]!);
    }

    [Fact]
    public async Task HandleCancelFilter_cancels_the_token_of_that_call()
    {
        FdyTimelineFilterRequest? seen = null;
        TaskCompletionSource gate = new();
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.FilterMode, FdyTimelineFilterMode.Remote)
            .Add(c => c.Filter, async (FdyTimelineFilterRequest r) => { seen = r; await gate.Task; }));
        Task running = cut.InvokeAsync(() => cut.Instance.HandleFilter(4, new[] { "note" }));
        Assert.NotNull(seen);
        Assert.Equal(new[] { "note" }, seen.Types);
        Assert.False(seen.Cancellation.IsCancellationRequested);
        await cut.InvokeAsync(() => cut.Instance.HandleCancelFilter(4));
        Assert.True(seen.Cancellation.IsCancellationRequested);
        gate.SetResult();
        await running;
    }

    [Fact]
    public async Task A_filter_cancelled_through_its_own_token_completes()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.FilterMode, FdyTimelineFilterMode.Remote)
            .Add(c => c.Filter, (FdyTimelineFilterRequest r) => Task.Delay(Timeout.Infinite, r.Cancellation)));
        Task running = cut.InvokeAsync(() => cut.Instance.HandleFilter(6, new[] { "note" }));
        await cut.InvokeAsync(() => cut.Instance.HandleCancelFilter(6));
        await running;
    }

    [Fact]
    public async Task A_filter_cancelled_by_something_else_still_throws()
    {
        using CancellationTokenSource timeout = new();
        timeout.Cancel();
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.FilterMode, FdyTimelineFilterMode.Remote)
            .Add(c => c.Filter, (FdyTimelineFilterRequest r) => Task.Delay(Timeout.Infinite, timeout.Token)));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cut.InvokeAsync(() => cut.Instance.HandleFilter(7, new[] { "note" })));
    }

    [Fact]
    public async Task Dispose_cancels_the_token_of_a_pending_filter()
    {
        FdyTimelineFilterRequest? seen = null;
        TaskCompletionSource gate = new();
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.FilterMode, FdyTimelineFilterMode.Remote)
            .Add(c => c.Filter, async (FdyTimelineFilterRequest r) => { seen = r; await gate.Task; }));
        Task running = cut.InvokeAsync(() => cut.Instance.HandleFilter(5, new[] { "status" }));
        Assert.NotNull(seen);
        await cut.Instance.DisposeAsync();
        Assert.True(seen.Cancellation.IsCancellationRequested);
        gate.SetResult();
        await running;
    }

    [Fact]
    public void New_type_labels_bind_the_feed_again()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        cut.Render(p => p.Add(c => c.Types, AllTypes.Select(t => t with { Label = t.Label + "!" }).ToList()));
        Assert.Equal(2, JSInterop.Invocations["FreedayBlazor.timelineOn"].Count());
    }

    [Fact]
    public async Task Unsubscribes_the_timeline_token_on_dispose()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 7));
    }

    [Fact]
    public void Parameter_errors_throw()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Feed(p => p.Add(c => c.HeadingLevel, 7)));
        Assert.Contains("Filter", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.FilterMode, FdyTimelineFilterMode.Remote))).Message);
        Assert.Contains("LoadMore", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.HasMore, true))).Message);
        Assert.Contains("DetailsTemplate", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.HasDetails, _ => true))).Message);
        Assert.Contains("\"n1\"", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.Types, AllTypes.Take(2).ToList()))).Message);
        Assert.Contains("\"info\"", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.Selected, new[] { "info" }))).Message);
        Assert.Contains("Today", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.Today, "2026-02-30"))).Message);
        Assert.Contains("time zone", Assert.ThrowsAny<ArgumentException>(() => Render<FdyTimeline<FdyTimelineEvent>>(p =>
            p.Add(c => c.Events, new[] { new FdyTimelineEvent("z", "2026-12-15T09:00Z", "note", "T") }))).Message);
    }
}
