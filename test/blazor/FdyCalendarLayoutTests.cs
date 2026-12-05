using System.Text.Json.Nodes;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendarLayout against test/fixtures/calendar: the cases and golden output the JS core is held to.</summary>
public class FdyCalendarLayoutTests
{
    private static readonly string Dir = Path.Combine(AppContext.BaseDirectory, "fixtures", "calendar");

    private static JsonArray Cases() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "cases.json")))!.AsArray();

    private static JsonObject Expected() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "expected.json")))!.AsObject();

    public static IEnumerable<object[]> Names() => Cases()
        .Where(c => c!["jsOnly"]?.GetValue<bool>() != true)
        .Select(c => new object[] { c!["name"]!.GetValue<string>() });

    private static IReadOnlyList<FdyCalendarEntry> Entries(JsonNode c) => c["entries"]!.AsArray()
        .Select(e => new FdyCalendarEntry(e!["key"]!.GetValue<string>(), e["start"]!.GetValue<string>(),
            e["end"]?.GetValue<string>(), e["allDay"]!.GetValue<bool>()))
        .ToList();

    private static JsonNode Run(JsonNode c)
    {
        var opts = c["opts"]!;
        if (c["fn"]!.GetValue<string>() == "agendaDays")
        {
            return ToJson(FdyCalendarLayout.AgendaDays(Entries(c), opts["from"]!.GetValue<string>(), opts["to"]!.GetValue<string>()));
        }
        var weekStart = opts["weekStart"]!.GetValue<string>() == "sunday" ? FdyWeekStart.Sunday : FdyWeekStart.Monday;
        return ToJson(FdyCalendarLayout.LayoutMonth(Entries(c), opts["month"]!.GetValue<string>(), weekStart,
            opts["maxPerDay"]!.GetValue<int>(), opts["today"]?.GetValue<string>()));
    }

    private static JsonNode ToJson(FdyCalendarMonth month) => new JsonObject
    {
        ["weeks"] = new JsonArray(month.Weeks.Select(w => (JsonNode)new JsonObject
        {
            ["days"] = new JsonArray(w.Days.Select(d => (JsonNode)new JsonObject
            {
                ["date"] = d.Date,
                ["inMonth"] = d.InMonth,
                ["today"] = d.Today,
                ["rows"] = new JsonArray(d.Rows.Select(Row).ToArray()),
                ["hidden"] = new JsonArray(d.Hidden.Select(k => (JsonNode)JsonValue.Create(k)!).ToArray()),
                ["all"] = new JsonArray(d.All.Select(k => (JsonNode)JsonValue.Create(k)!).ToArray()),
            }).ToArray()),
        }).ToArray()),
    };

    private static JsonNode Row(FdyCalendarRow r) => r.Kind == FdyCalendarRowKind.Spacer
        ? new JsonObject { ["kind"] = "spacer" }
        : new JsonObject
        {
            ["kind"] = "event",
            ["key"] = r.Key,
            ["span"] = r.Span,
            ["continuesBefore"] = r.ContinuesBefore,
            ["continuesAfter"] = r.ContinuesAfter,
        };

    private static JsonNode ToJson(IReadOnlyList<FdyAgendaDay> days) => new JsonArray(days.Select(d => (JsonNode)new JsonObject
    {
        ["date"] = d.Date,
        ["items"] = new JsonArray(d.Items.Select(i => (JsonNode)new JsonObject
        {
            ["key"] = i.Key,
            ["part"] = i.Part,
            ["parts"] = i.Parts,
        }).ToArray()),
    }).ToArray());

    [Theory]
    [MemberData(nameof(Names))]
    public void Matches_the_js_core(string name)
    {
        var c = Cases().First(x => x!["name"]!.GetValue<string>() == name)!;
        var error = c["error"]?.GetValue<string>();
        if (error == "TypeError") { Assert.Throws<ArgumentException>(() => Run(c)); return; }
        if (error == "RangeError") { Assert.Throws<ArgumentOutOfRangeException>(() => Run(c)); return; }
        var expected = Expected()[name]!;
        var actual = Run(c);
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{name}\nexpected {expected.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Fact]
    public void A_zone_names_the_event()
    {
        var e = Assert.Throws<ArgumentException>(() => FdyCalendarLayout.LayoutMonth(
            new[] { new FdyCalendarEntry("z", "2026-12-03T09:00Z", null, false) }, "2026-12", FdyWeekStart.Monday, 3, null));
        Assert.Contains("\"z\"", e.Message);
        Assert.Contains("time zone", e.Message);
    }

    [Fact]
    public void An_undefined_week_start_is_refused()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => FdyCalendarLayout.LayoutMonth(
            new FdyCalendarEntry[0], "2026-12", (FdyWeekStart)5, 3, null));
    }

    [Fact]
    public void A_null_start_is_an_argument_error()
    {
        Assert.Throws<ArgumentException>(() => FdyCalendarLayout.LayoutMonth(
            new[] { new FdyCalendarEntry("k", null!, null, false) }, "2026-12", FdyWeekStart.Monday, 3, null));
    }
}
