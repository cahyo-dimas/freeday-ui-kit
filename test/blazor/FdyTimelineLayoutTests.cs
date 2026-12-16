using System.Text.Json.Nodes;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyTimelineLayout against test/fixtures/timeline: the cases and golden output the JS core is held to.</summary>
public class FdyTimelineLayoutTests
{
    private static readonly string Dir = Path.Combine(AppContext.BaseDirectory, "fixtures", "timeline");

    /// <summary>Cases C#'s types rule out before the layout runs: a number as text, and events that are no list.</summary>
    private static readonly HashSet<string> JsOnly = new(StringComparer.Ordinal) { "text-not-string", "not-an-array" };

    private static JsonArray Cases() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "cases.json")))!.AsArray();

    private static JsonObject Expected() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "expected.json")))!.AsObject();

    public static IEnumerable<object[]> Names() => Cases()
        .Select(c => c!["name"]!.GetValue<string>())
        .Where(n => !JsOnly.Contains(n))
        .Select(n => new object[] { n });

    /// <summary>An unknown level string becomes an undefined enum value, which the layout refuses as the core does.</summary>
    private static FdyTimelineLevel? Level(JsonNode? node) => node?.GetValue<string>() switch
    {
        null => null,
        "success" => FdyTimelineLevel.Success,
        "warning" => FdyTimelineLevel.Warning,
        "danger" => FdyTimelineLevel.Danger,
        "muted" => FdyTimelineLevel.Muted,
        _ => (FdyTimelineLevel)(-1),
    };

    private static IReadOnlyList<FdyTimelineEvent> Events(JsonNode c) => c["events"]!.AsArray()
        .Select(e => new FdyTimelineEvent(e!["key"]!.GetValue<string>(), e["at"]!.GetValue<string>(),
            e["type"]?.GetValue<string>()!, e["title"]?.GetValue<string>()!)
        {
            Text = e["text"]?.GetValue<string>(),
            Level = Level(e["level"]),
        })
        .ToList();

    private static JsonNode Run(JsonNode c) => new JsonArray(FdyTimelineLayout.GroupByDay(Events(c))
        .Select(d => (JsonNode)new JsonObject
        {
            ["date"] = d.Date,
            ["keys"] = new JsonArray(d.Events.Select(e => (JsonNode)JsonValue.Create(e.Key)!).ToArray()),
        })
        .ToArray());

    [Theory]
    [MemberData(nameof(Names))]
    public void Matches_the_js_core(string name)
    {
        var c = Cases().First(x => x!["name"]!.GetValue<string>() == name)!;
        var expected = Expected()[name]!;
        var throws = expected is JsonObject o ? o["throws"]?.GetValue<string>() : null;
        if (throws == "TypeError") { Assert.Throws<ArgumentException>(() => Run(c)); return; }
        if (throws == "RangeError") { Assert.Throws<ArgumentOutOfRangeException>(() => Run(c)); return; }
        var actual = Run(c);
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{name}\nexpected {expected.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Fact]
    public void A_zone_names_the_event()
    {
        var e = Assert.Throws<ArgumentException>(() => FdyTimelineLayout.GroupByDay(
            new[] { new FdyTimelineEvent("z", "2026-12-15T09:00Z", "note", "T") }));
        Assert.Contains("\"z\"", e.Message);
        Assert.Contains("time zone", e.Message);
    }

    [Fact]
    public void Returns_the_callers_own_objects()
    {
        var ev = new FdyTimelineEvent("a", "2026-12-15T09:00", "note", "A");
        Assert.Same(ev, FdyTimelineLayout.GroupByDay(new[] { ev })[0].Events[0]);
    }
}
