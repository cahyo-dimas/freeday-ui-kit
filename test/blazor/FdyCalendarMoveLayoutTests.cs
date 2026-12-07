using System.Text.Json.Nodes;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendarLayout.ShiftDates and ApplyMove against test/fixtures/calendar/moves.json, the cases the JS
/// core's shiftCalendarDates and applyCalendarMove are held to.</summary>
public class FdyCalendarMoveLayoutTests
{
    private sealed record Ev(string Key, string Start, string? End);

    private static readonly string FixturePath = Path.Combine(AppContext.BaseDirectory, "fixtures", "calendar", "moves.json");

    private static JsonObject Fixtures() => JsonNode.Parse(File.ReadAllText(FixturePath))!.AsObject();

    private static JsonNode Case(string list, string name) =>
        Fixtures()[list]!.AsArray().First(c => c!["name"]!.GetValue<string>() == name)!;

    private static IEnumerable<object[]> NamesOf(string list) => Fixtures()[list]!.AsArray()
        .Where(c => c!["jsOnly"]?.GetValue<bool>() != true)
        .Select(c => new object[] { c!["name"]!.GetValue<string>() });

    public static IEnumerable<object[]> ShiftNames() => NamesOf("shift");

    public static IEnumerable<object[]> ApplyNames() => NamesOf("apply");

    private static FdyCalendarDates Dates(JsonNode n) => new(n["start"]!.GetValue<string>(), n["end"]?.GetValue<string>());

    private static JsonNode DatesJson(FdyCalendarDates d) => new JsonObject { ["start"] = d.Start, ["end"] = d.End };

    private static FdyCalendarMove MoveOf(JsonNode n) =>
        new(n["key"]!.GetValue<string>(), n["days"]!.GetValue<int>(), Dates(n["from"]!), Dates(n["to"]!));

    private static List<Ev> Events(JsonNode c) => c["events"]!.AsArray()
        .Select(e => new Ev(e!["key"]!.GetValue<string>(), e["start"]!.GetValue<string>(), e["end"]?.GetValue<string>()))
        .ToList();

    private static IReadOnlyList<Ev> Apply(IReadOnlyList<Ev> events, FdyCalendarMove move) =>
        FdyCalendarLayout.ApplyMove<Ev>(events, move, e => e.Key, (e, start, end) => e with { Start = start, End = end });

    private static JsonNode EventsJson(IReadOnlyList<Ev> events) => new JsonArray(events
        .Select(e => (JsonNode)new JsonObject { ["key"] = e.Key, ["start"] = e.Start, ["end"] = e.End }).ToArray());

    [Theory]
    [MemberData(nameof(ShiftNames))]
    public void ShiftDates_matches_the_js_core(string name)
    {
        JsonNode c = Case("shift", name);
        FdyCalendarDates dates = Dates(c["dates"]!);
        int days = c["days"]!.GetValue<int>();
        string? error = c["error"]?.GetValue<string>();
        if (error == "TypeError") { Assert.Throws<ArgumentException>(() => FdyCalendarLayout.ShiftDates(dates, days)); return; }
        if (error == "RangeError") { Assert.Throws<ArgumentOutOfRangeException>(() => FdyCalendarLayout.ShiftDates(dates, days)); return; }
        JsonNode actual = DatesJson(FdyCalendarLayout.ShiftDates(dates, days));
        Assert.True(JsonNode.DeepEquals(c["expect"], actual), $"{name}\nexpected {c["expect"]!.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Theory]
    [MemberData(nameof(ApplyNames))]
    public void ApplyMove_matches_the_js_core(string name)
    {
        JsonNode c = Case("apply", name);
        List<Ev> events = Events(c);
        FdyCalendarMove move = MoveOf(c["move"]!);
        string? error = c["error"]?.GetValue<string>();
        if (error == "TypeError") { Assert.Throws<ArgumentException>(() => Apply(events, move)); return; }
        JsonNode actual = EventsJson(Apply(events, move));
        Assert.True(JsonNode.DeepEquals(c["expect"], actual), $"{name}\nexpected {c["expect"]!.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Fact]
    public void ApplyMove_returns_a_new_list_and_leaves_the_input_untouched()
    {
        JsonNode c = Case("apply", "the moved event is replaced in place");
        List<Ev> input = Events(c);
        List<Ev> copy = input.ToList();
        IReadOnlyList<Ev> output = Apply(input, MoveOf(c["move"]!));
        Assert.NotSame(input, output);
        Assert.Equal(copy, input);
        Assert.Same(input[0], output[0]);
        Assert.Equal(new Ev("b", "2026-12-05", "2026-12-07"), output[1]);
    }

    [Fact]
    public void ApplyMove_throws_ArgumentNullException_for_a_move_without_To()
    {
        JsonNode c = Case("apply", "the moved event is replaced in place");
        FdyCalendarMove move = MoveOf(c["move"]!) with { To = null! };
        ArgumentNullException error = Assert.Throws<ArgumentNullException>(() => Apply(Events(c), move));
        Assert.Equal("move.To", error.ParamName);
    }
}
