using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendar: the spec §5 markup from FdyCalendarLayout, controlled Month and View, OnOpen and OnDay, and
/// "today" read from the browser (FreedayBlazor.today) after the first render, never from DateTime.Today.</summary>
public class FdyCalendarTests : BunitContext
{
    private sealed record Ev(string Id, string Title, string From, string? To, FdyCalendarLevel? Level, bool Locked);

    /// <summary>December 2026, the same events as the Vue and React fixtures.</summary>
    private static readonly IReadOnlyList<Ev> December = new List<Ev>
    {
        new("cuti", "Ani on leave", "2026-12-03", "2026-12-05", FdyCalendarLevel.Warning, false),
        new("proyek", "Warehouse move", "2026-12-06", "2026-12-09", FdyCalendarLevel.Info, false),
        new("rapat", "Standup", "2026-12-03T09:00", "2026-12-03T10:00", null, false),
        new("audit", "Stock audit", "2026-12-03T13:30", "2026-12-03T15:00", FdyCalendarLevel.Danger, false),
        new("demo", "Vendor demo", "2026-12-03T16:00", null, null, false),
        new("malam", "Night shift", "2026-12-10T22:00", "2026-12-11T02:00", null, false),
        new("libur", "Christmas", "2026-12-25", null, FdyCalendarLevel.Success, true),
        new("tahun", "Year end", "2026-12-31", "2027-01-01", null, false),
    };

    public FdyCalendarTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.calendarOn", _ => true).SetResult(9);
        JSInterop.Setup<bool>("FreedayCalendar.openDay", _ => true).SetResult(true);
    }

    private IRenderedComponent<FdyCalendar<Ev>> Calendar(IReadOnlyList<Ev> events, string month,
        Action<ComponentParameterCollectionBuilder<FdyCalendar<Ev>>> more)
        => Render<FdyCalendar<Ev>>(p =>
        {
            p.Add(c => c.Events, events).Add(c => c.EventKey, e => e.Id).Add(c => c.StartOf, e => e.From)
             .Add(c => c.EndOf, e => e.To).Add(c => c.LevelOf, e => e.Level).Add(c => c.LockedOf, e => e.Locked)
             .Add(c => c.Month, month);
            more(p);
        });

    private static IReadOnlyList<FdyCalendarEntry> Entries(IReadOnlyList<Ev> events)
        => events.Select(e => new FdyCalendarEntry(e.Id, e.From, e.To, !e.From.Contains('T'))).ToList();

    [Fact]
    public void Month_view_renders_the_markup_contract_from_the_layout()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        var root = cut.Find(".fdy-calendar");
        Assert.True(root.HasAttribute("data-fdy-calendar"));
        Assert.Equal("2026-12", root.GetAttribute("data-month"));
        Assert.Equal("month", root.GetAttribute("data-view"));
        Assert.Equal("2026-12-05", root.GetAttribute("data-today"));
        Assert.Equal("true", cut.Find(".fdy-calendar__views [data-view='month']").GetAttribute("aria-pressed"));
        Assert.Equal("false", cut.Find(".fdy-calendar__views [data-view='agenda']").GetAttribute("aria-pressed"));
        Assert.Equal(new[] { "1", "2", "3", "4", "5", "6", "7" }, cut.FindAll(".fdy-calendar__weekday").Select(w => w.GetAttribute("data-weekday")));
        Assert.Equal("", cut.Find(".fdy-calendar__title").TextContent);
        Assert.Equal("", cut.Find(".fdy-calendar__today").TextContent);

        /* Every day against the C# layout: rows (event keys, "-" for a spacer), "+N more" count and the panel's list. */
        var expected = FdyCalendarLayout.LayoutMonth(Entries(December), "2026-12", FdyWeekStart.Monday, 3, "2026-12-05");
        Assert.Equal(expected.Weeks.Count, cut.FindAll(".fdy-calendar__week").Count);
        foreach (var day in expected.Weeks.SelectMany(w => w.Days))
        {
            var cell = cut.Find($".fdy-calendar__day[data-date='{day.Date}']");
            Assert.Equal(day.Rows.Select(r => r.Kind == FdyCalendarRowKind.Event ? r.Key! : "-"),
                cell.QuerySelectorAll(".fdy-calendar__rows > li").Select(li => li.GetAttribute("data-key") ?? "-"));
            Assert.Equal(day.All.Count.ToString(), cell.QuerySelector(".fdy-calendar__date")!.GetAttribute("data-count"));
            var more = cell.QuerySelector(".fdy-calendar__more");
            Assert.Equal(day.Hidden.Count, more is null ? 0 : int.Parse(more.GetAttribute("data-count")!));
            var panel = cell.QuerySelector(".fdy-calendar__panel");
            Assert.Equal(day.All, panel is null ? Array.Empty<string>() : panel.QuerySelectorAll(".fdy-calendar__list > li").Select(li => li.GetAttribute("data-key")!).ToArray());
            Assert.Equal(!day.InMonth, cell.HasAttribute("data-outside"));
            Assert.Equal(day.Today, cell.HasAttribute("data-today"));
        }

        var d3 = cut.Find(".fdy-calendar__day[data-date='2026-12-03']");
        var date = d3.QuerySelector(".fdy-calendar__date")!;
        Assert.Equal("3", date.TextContent);
        Assert.Equal("-1", date.GetAttribute("tabindex"));
        var bar = d3.QuerySelector(".fdy-calendar__rows [data-key='cuti']")!;
        Assert.Equal("fdy-calendar__event fdy-calendar__event--warning", bar.GetAttribute("class"));
        Assert.Equal("3", bar.GetAttribute("data-span"));
        Assert.True(bar.HasAttribute("data-all-day"));
        Assert.Null(bar.GetAttribute("style"));
        Assert.Equal("-1", bar.QuerySelector(".fdy-calendar__open")!.GetAttribute("tabindex"));
        Assert.Equal("cuti", bar.QuerySelector(".fdy-calendar__label")!.TextContent);
        var rapat = d3.QuerySelector(".fdy-calendar__rows [data-key='rapat']")!;
        Assert.Equal("fdy-calendar__event", rapat.GetAttribute("class"));
        Assert.False(rapat.HasAttribute("data-all-day"));
        Assert.Equal("09:00", rapat.QuerySelector(".fdy-calendar__open > time.fdy-calendar__time")!.GetAttribute("datetime"));
        Assert.Equal("", rapat.QuerySelector("time")!.TextContent);
        Assert.Equal("", d3.QuerySelector(".fdy-calendar__more")!.TextContent);
        Assert.Equal("true", d3.QuerySelector(".fdy-calendar__dots")!.GetAttribute("aria-hidden"));
        var panel3 = d3.QuerySelector(".fdy-calendar__panel")!;
        Assert.True(panel3.HasAttribute("hidden"));
        Assert.Equal("dialog", panel3.GetAttribute("role"));
        Assert.Equal("", panel3.QuerySelector(".fdy-calendar__panel-title")!.TextContent);
        Assert.Null(panel3.QuerySelector(".fdy-calendar__open")!.GetAttribute("tabindex"));
        Assert.Equal("true", cut.Find(".fdy-calendar__day[data-date='2026-12-04'] .fdy-calendar__rows > li.fdy-calendar__spacer").GetAttribute("aria-hidden"));
        Assert.True(cut.Find(".fdy-calendar__day[data-date='2026-12-06'] .fdy-calendar__rows [data-key='proyek']").HasAttribute("data-continues-after"));
        Assert.True(cut.Find(".fdy-calendar__day[data-date='2026-12-07'] .fdy-calendar__rows [data-key='proyek']").HasAttribute("data-continues-before"));
        Assert.True(cut.Find(".fdy-calendar__rows [data-key='libur']").HasAttribute("data-locked"));
        Assert.False(bar.HasAttribute("data-locked"));
        Assert.Empty(cut.FindAll("[id]"));
    }

    [Fact]
    public void EventContent_renders_in_the_cell_the_panel_and_the_agenda()
    {
        RenderFragment<Ev> content = e => b => b.AddMarkupContent(0, "<b class=\"t\">" + e.Title + "</b>");
        var month = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.EventContent, content));
        Assert.Equal(new[] { "Ani on leave", "Ani on leave", "Ani on leave", "Ani on leave" },
            month.FindAll("[data-key='cuti'] .fdy-calendar__label > b.t").Select(b => b.TextContent));
        var agenda = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.View, FdyCalendarView.Agenda).Add(c => c.EventContent, content));
        Assert.Equal(3, agenda.FindAll("[data-key='cuti'] .fdy-calendar__label > b.t").Count);
    }

    [Fact]
    public void Agenda_view_renders_the_layouts_days_with_parts()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.View, FdyCalendarView.Agenda));
        Assert.Empty(cut.FindAll(".fdy-calendar__month"));
        Assert.Equal("agenda", cut.Find(".fdy-calendar").GetAttribute("data-view"));
        Assert.Equal("true", cut.Find(".fdy-calendar__views [data-view='agenda']").GetAttribute("aria-pressed"));
        var expected = FdyCalendarLayout.AgendaDays(Entries(December), "2026-12-01", "2026-12-31");
        var sections = cut.FindAll(".fdy-calendar__agenda-day");
        Assert.Equal(expected.Select(d => d.Date), sections.Select(s => s.GetAttribute("data-date")));
        for (int i = 0; i < expected.Count; i++)
        {
            Assert.Equal(expected[i].Items.Select(it => it.Key),
                sections[i].QuerySelectorAll(".fdy-calendar__list > li").Select(li => li.GetAttribute("data-key")));
        }
        var proyek = cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-07'] [data-key='proyek']");
        Assert.Equal("2", proyek.GetAttribute("data-part"));
        Assert.Equal("4", proyek.GetAttribute("data-parts"));
        Assert.Equal("", proyek.QuerySelector(".fdy-calendar__open > .fdy-calendar__part")!.TextContent);
        var libur = cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-25'] [data-key='libur']");
        Assert.Null(libur.GetAttribute("data-part"));
        Assert.Null(libur.QuerySelector(".fdy-calendar__part"));
        Assert.Equal("", cut.Find(".fdy-calendar__agenda-date").TextContent);
    }

    [Fact]
    public void An_agenda_month_without_events_renders_the_empty_state()
    {
        var cut = Calendar(December, "2027-02", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.View, FdyCalendarView.Agenda));
        Assert.Empty(cut.FindAll(".fdy-calendar__agenda-day"));
        Assert.Equal("", cut.Find(".fdy-calendar__agenda > .fdy-state.fdy-calendar__empty > p.fdy-state__title").TextContent);
    }

    [Fact]
    public async Task Today_comes_from_the_browser_after_the_first_render()
    {
        var pending = JSInterop.Setup<string>("FreedayBlazor.today");
        var cut = Calendar(December, "2026-12", p => { });
        Assert.Null(cut.Find(".fdy-calendar").GetAttribute("data-today"));
        Assert.Empty(cut.FindAll(".fdy-calendar__day[data-today]"));
        await cut.InvokeAsync(() => pending.SetResult("2026-12-17"));
        cut.WaitForAssertion(() => Assert.Equal("2026-12-17", cut.Find(".fdy-calendar").GetAttribute("data-today")));
        Assert.Equal("2026-12-17", Assert.Single(cut.FindAll(".fdy-calendar__day[data-today]")).GetAttribute("data-date"));
    }

    [Fact]
    public void A_given_Today_never_asks_the_browser()
    {
        Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        Assert.Empty(JSInterop.Invocations["FreedayBlazor.today"]);
    }

    [Fact]
    public async Task Navigation_is_raised_through_MonthChanged_and_a_month_the_parent_keeps_changes_nothing()
    {
        List<string> asked = new();
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.MonthChanged, EventCallback.Factory.Create<string>(this, m => asked.Add(m))));
        await cut.InvokeAsync(() => cut.Instance.HandleNavigate(new FdyCalendarNavigate("2027-01", "month", "next")));
        Assert.Equal(new[] { "2027-01" }, asked);
        Assert.Equal("2026-12", cut.Find(".fdy-calendar").GetAttribute("data-month"));
        await cut.InvokeAsync(() => cut.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "month", "today")));
        Assert.Equal(new[] { "2027-01" }, asked);
        cut.Render(p => p.Add(c => c.Month, "2027-01"));
        Assert.Equal("2027-01", cut.Find(".fdy-calendar").GetAttribute("data-month"));
        Assert.NotNull(cut.Find(".fdy-calendar__day[data-date='2027-01-31']"));
    }

    [Fact]
    public async Task A_bound_view_is_the_parents_and_an_unbound_view_is_kept_by_the_component()
    {
        List<FdyCalendarView> reported = new();
        var bound = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.View, FdyCalendarView.Month)
            .Add(c => c.ViewChanged, EventCallback.Factory.Create<FdyCalendarView>(this, v => reported.Add(v))));
        await bound.InvokeAsync(() => bound.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "agenda", "view")));
        Assert.Equal(new[] { FdyCalendarView.Agenda }, reported);
        Assert.NotEmpty(bound.FindAll(".fdy-calendar__month"));
        bound.Render(p => p.Add(c => c.View, FdyCalendarView.Agenda));
        Assert.Equal("agenda", bound.Find(".fdy-calendar").GetAttribute("data-view"));
        Assert.NotEmpty(bound.FindAll(".fdy-calendar__agenda"));
        Assert.Empty(bound.FindAll(".fdy-calendar__month"));

        var free = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        await free.InvokeAsync(() => free.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "agenda", "view")));
        free.WaitForAssertion(() => Assert.NotEmpty(free.FindAll(".fdy-calendar__agenda")));
        Assert.Equal("agenda", free.Find(".fdy-calendar").GetAttribute("data-view"));
        free.Render(p => p.Add(c => c.View, FdyCalendarView.Month));
        Assert.Equal("agenda", free.Find(".fdy-calendar").GetAttribute("data-view"));
        var ex = await Assert.ThrowsAsync<ArgumentException>(() => free.InvokeAsync(() => free.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "week", "view"))));
        Assert.Contains("\"week\"", ex.Message);
    }

    [Fact]
    public async Task Open_and_day_reach_their_callbacks_and_the_panel_opens_unless_prevented()
    {
        string? opened = null;
        List<string> days = new();
        bool prevent = false;
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.OnOpen, EventCallback.Factory.Create<string>(this, k => opened = k))
            .Add(c => c.OnDay, EventCallback.Factory.Create<FdyCalendarDayRequest>(this, r => { days.Add(r.Date); if (prevent) r.PreventDefault(); })));
        var methods = JsonSerializer.Serialize(JSInterop.Invocations["FreedayBlazor.calendarOn"].Single().Arguments[2]);
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":\"HandleDay\",\"lift\":null,\"move\":\"HandleMove\"}", methods);

        await cut.InvokeAsync(() => cut.Instance.HandleOpen(new FdyCalendarOpen("audit")));
        Assert.Equal("audit", opened);

        await cut.InvokeAsync(() => cut.Instance.HandleDay(new FdyCalendarDayClick("2026-12-03")));
        var open = Assert.Single(JSInterop.Invocations["FreedayCalendar.openDay"]);
        Assert.Equal("2026-12-03", open.Arguments[1]);
        prevent = true;
        await cut.InvokeAsync(() => cut.Instance.HandleDay(new FdyCalendarDayClick("2026-12-10")));
        Assert.Single(JSInterop.Invocations["FreedayCalendar.openDay"]);
        Assert.Equal(new[] { "2026-12-03", "2026-12-10" }, days);
    }

    [Fact]
    public void Without_OnDay_the_kit_opens_the_panel_itself()
    {
        Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        var methods = JsonSerializer.Serialize(JSInterop.Invocations["FreedayBlazor.calendarOn"].Single().Arguments[2]);
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null,\"lift\":null,\"move\":\"HandleMove\"}", methods);
    }

    [Fact]
    public void WeekStart_and_MaxPerDay_reach_the_layout()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.WeekStart, FdyWeekStart.Sunday).Add(c => c.MaxPerDay, 2));
        Assert.Equal(new[] { "7", "1", "2", "3", "4", "5", "6" }, cut.FindAll(".fdy-calendar__weekday").Select(w => w.GetAttribute("data-weekday")));
        Assert.Equal("2026-11-29", cut.Find(".fdy-calendar__day").GetAttribute("data-date"));
        Assert.Equal("3", cut.Find(".fdy-calendar__day[data-date='2026-12-03'] .fdy-calendar__more").GetAttribute("data-count"));
    }

    [Fact]
    public void Bad_data_throws_an_ArgumentException_naming_the_event()
    {
        var zoned = December.Append(new Ev("zoned", "Zoned", "2026-12-04T09:00Z", null, null, false)).ToList();
        var ex = Assert.ThrowsAny<ArgumentException>(() => Calendar(zoned, "2026-12", p => p.Add(c => c.Today, "2026-12-05")));
        Assert.Contains("\"zoned\"", ex.Message);
        var odd = December.Append(new Ev("odd", "Odd", "2026-12-04", null, (FdyCalendarLevel)42, false)).ToList();
        var level = Assert.ThrowsAny<ArgumentException>(() => Calendar(odd, "2026-12", p => p.Add(c => c.Today, "2026-12-05")));
        Assert.Contains("\"odd\"", level.Message);
    }

    [Fact]
    public void Unmatched_attributes_land_on_the_root_and_class_merges()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .AddUnmatched("data-fdy-text-today", "This month").AddUnmatched("class", "wide").AddUnmatched("id", "cal"));
        var root = cut.Find(".fdy-calendar");
        Assert.Equal("This month", root.GetAttribute("data-fdy-text-today"));
        Assert.Equal("fdy-calendar wide", root.GetAttribute("class"));
        Assert.Equal("cal", root.GetAttribute("id"));
    }

    [Fact]
    public async Task Unsubscribes_the_calendar_token_on_dispose()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 9));
    }
}
