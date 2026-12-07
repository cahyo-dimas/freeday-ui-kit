using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendar rescheduling (3.39.0): the Movable markup, CanMove answering a lift once for every target,
/// and OnMove. The gestures themselves are the enhancer's (browser/calendar-move.mjs) and the round trip is the
/// Server harness's (browser/blazor-server.mjs).</summary>
public class FdyCalendarMoveTests : BunitContext
{
    private sealed record Ev(string Id, string Title, string From, string? To, bool Locked);

    private static readonly IReadOnlyList<Ev> December = new List<Ev>
    {
        new("cuti", "Ani on leave", "2026-12-03", "2026-12-05", false),
        new("audit", "Stock audit", "2026-12-03T13:30", "2026-12-03T15:00", false),
        new("demo", "Vendor demo", "2026-12-03T16:00", null, false),
        new("libur", "Christmas", "2026-12-25", null, true),
    };

    private static readonly FdyCalendarDates AuditDates = new("2026-12-03T13:30", "2026-12-03T15:00");

    public FdyCalendarMoveTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.calendarOn", _ => true).SetResult(9);
    }

    private IRenderedComponent<FdyCalendar<Ev>> Calendar(Action<ComponentParameterCollectionBuilder<FdyCalendar<Ev>>> more)
        => Render<FdyCalendar<Ev>>(p =>
        {
            p.Add(c => c.Events, December).Add(c => c.EventKey, e => e.Id).Add(c => c.StartOf, e => e.From)
             .Add(c => c.EndOf, e => e.To).Add(c => c.LockedOf, e => e.Locked)
             .Add(c => c.Month, "2026-12").Add(c => c.Today, "2026-12-05");
            more(p);
        });

    /// <summary>The methods object the n-th calendarOn call handed the bridge, as JSON.</summary>
    private string Methods(int call) => JsonSerializer.Serialize(JSInterop.Invocations["FreedayBlazor.calendarOn"][call].Arguments[2]);

    [Fact]
    public void Movable_marks_every_event_with_its_dates_and_puts_a_Move_button_on_unlocked_panel_events()
    {
        var cut = Calendar(p => p.Add(c => c.Movable, true));
        Assert.Equal("", cut.Find(".fdy-calendar").GetAttribute("data-fdy-calendar-move"));
        var cuti = cut.FindAll(".fdy-calendar__event[data-key='cuti']");
        Assert.NotEmpty(cuti);
        Assert.All(cuti, li =>
        {
            Assert.Equal("2026-12-03", li.GetAttribute("data-start"));
            Assert.Equal("2026-12-05", li.GetAttribute("data-end"));
        });
        Assert.All(cut.FindAll(".fdy-calendar__event[data-key='demo']"), li =>
        {
            Assert.Equal("2026-12-03T16:00", li.GetAttribute("data-start"));
            Assert.False(li.HasAttribute("data-end"));
        });
        Assert.Empty(cut.FindAll(".fdy-calendar__rows .fdy-calendar__move"));
        var panelCuti = cut.Find(".fdy-calendar__day[data-date='2026-12-03'] .fdy-calendar__panel [data-key='cuti']");
        Assert.Equal(new[] { "fdy-calendar__open", "fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" },
            panelCuti.Children.Select(c => c.GetAttribute("class")));
        var move = panelCuti.Children[1];
        Assert.Equal("button", move.GetAttribute("type"));
        Assert.Equal("", move.TextContent);
        Assert.Null(move.GetAttribute("aria-label"));
        Assert.Equal(3, cut.FindAll(".fdy-calendar__day[data-date='2026-12-03'] .fdy-calendar__panel .fdy-calendar__move").Count);
        Assert.Empty(cut.FindAll(".fdy-calendar__day[data-date='2026-12-25'] .fdy-calendar__move"));
    }

    [Fact]
    public void Movable_agenda_events_carry_the_Move_button_after_open()
    {
        var cut = Calendar(p => p.Add(c => c.Movable, true).Add(c => c.View, FdyCalendarView.Agenda));
        var cuti = cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-04'] [data-key='cuti']");
        Assert.Equal(new[] { "fdy-calendar__open", "fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" },
            cuti.Children.Select(c => c.GetAttribute("class")));
        Assert.NotNull(cuti.QuerySelector(".fdy-calendar__open > .fdy-calendar__part"));
        Assert.Equal("2026-12-03", cuti.GetAttribute("data-start"));
        Assert.Null(cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-25'] [data-key='libur']").QuerySelector(".fdy-calendar__move"));
    }

    [Fact]
    public void Without_Movable_the_markup_is_the_3_37_one_and_move_is_still_wired()
    {
        var cut = Calendar(p => { });
        Assert.False(cut.Find(".fdy-calendar").HasAttribute("data-fdy-calendar-move"));
        Assert.Empty(cut.FindAll("[data-start], [data-end], .fdy-calendar__move"));
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null,\"lift\":null,\"move\":\"HandleMove\"}", Methods(0));
    }

    [Fact]
    public void Move_is_always_wired_and_lift_only_with_CanMove()
    {
        Calendar(p => p.Add(c => c.Movable, true).Add(c => c.CanMove, (Ev e, FdyCalendarDates to) => (string?)null));
        Calendar(p => p.Add(c => c.Movable, true));
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null,\"lift\":\"HandleLift\",\"move\":\"HandleMove\"}", Methods(0));
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null,\"lift\":null,\"move\":\"HandleMove\"}", Methods(1));
    }

    [Fact]
    public void CanMove_answers_a_lift_once_for_every_target_with_the_refused_dates()
    {
        List<string> asked = new();
        var cut = Calendar(p => p.Add(c => c.Movable, true).Add(c => c.CanMove, (Ev e, FdyCalendarDates to) =>
        {
            asked.Add(e.Id + ">" + to.Start);
            return to.Start.StartsWith("2026-12-10", StringComparison.Ordinal) ? "Stocktake day" : null;
        }));
        FdyCalendarLift lift = new("audit", AuditDates, new[]
        {
            new FdyCalendarTarget("2026-12-09", new FdyCalendarDates("2026-12-09T13:30", "2026-12-09T15:00")),
            new FdyCalendarTarget("2026-12-10", new FdyCalendarDates("2026-12-10T13:30", "2026-12-10T15:00")),
        });
        IReadOnlyDictionary<string, string> refused = cut.Instance.HandleLift(lift);
        KeyValuePair<string, string> only = Assert.Single(refused);
        Assert.Equal("2026-12-10", only.Key);
        Assert.Equal("Stocktake day", only.Value);
        Assert.Equal(new[] { "audit>2026-12-09T13:30", "audit>2026-12-10T13:30" }, asked);
    }

    [Fact]
    public void A_lift_for_a_key_no_event_has_throws()
    {
        var cut = Calendar(p => p.Add(c => c.Movable, true).Add(c => c.CanMove, (Ev e, FdyCalendarDates to) => (string?)null));
        var ex = Assert.Throws<ArgumentException>(() => cut.Instance.HandleLift(new FdyCalendarLift("gone", AuditDates, Array.Empty<FdyCalendarTarget>())));
        Assert.Contains("\"gone\"", ex.Message);
    }

    [Fact]
    public async Task OnMove_receives_the_move_from_JS()
    {
        FdyCalendarMove? got = null;
        var cut = Calendar(p => p.Add(c => c.Movable, true)
            .Add(c => c.OnMove, EventCallback.Factory.Create<FdyCalendarMove>(this, m => got = m)));
        FdyCalendarMove move = new("audit", 8, AuditDates, new FdyCalendarDates("2026-12-11T13:30", "2026-12-11T15:00"));
        await cut.InvokeAsync(() => cut.Instance.HandleMove(move));
        Assert.Equal(move, got);
    }

    [Fact]
    public async Task Movable_turned_on_after_the_first_render_still_reaches_OnMove()
    {
        FdyCalendarMove? got = null;
        var cut = Calendar(p => p.Add(c => c.OnMove, EventCallback.Factory.Create<FdyCalendarMove>(this, m => got = m)));
        Assert.False(cut.Find(".fdy-calendar").HasAttribute("data-fdy-calendar-move"));
        cut.Render(p => p.Add(c => c.Movable, true));
        Assert.True(cut.Find(".fdy-calendar").HasAttribute("data-fdy-calendar-move"));
        Assert.NotEmpty(cut.FindAll(".fdy-calendar__event[data-start]"));
        Assert.Single(JSInterop.Invocations["FreedayBlazor.calendarOn"]);
        Assert.Contains("\"move\":\"HandleMove\"", Methods(0));
        FdyCalendarMove move = new("audit", 8, AuditDates, new FdyCalendarDates("2026-12-11T13:30", "2026-12-11T15:00"));
        await cut.InvokeAsync(() => cut.Instance.HandleMove(move));
        Assert.Equal(move, got);
    }
}
