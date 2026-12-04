using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyBoard.ApplyMove, case for case with test/board-move.test.mjs (applyBoardMove).</summary>
public class FdyBoardApplyMoveTests
{
    private sealed record Card(string Id, string Col);

    private static readonly IReadOnlyList<Card> Cards = new List<Card>
    {
        new("a", "todo"), new("b", "todo"), new("c", "done"), new("d", "todo"),
    };

    private static IReadOnlyList<Card> Apply(IReadOnlyList<Card> cards, FdyBoardMove move, Func<Card, string, Card> withColumn)
        => FdyBoard.ApplyMove(cards, move, c => c.Id, c => c.Col, withColumn);

    private static IReadOnlyList<Card> Apply(IReadOnlyList<Card> cards, FdyBoardMove move)
        => Apply(cards, move, (c, col) => c with { Col = col });

    private static string Lanes(IEnumerable<Card> list) => string.Join(" ", new[] { "todo", "done" }
        .Select(k => k + ":" + string.Concat(list.Where(c => c.Col == k).Select(c => c.Id))));

    private static FdyBoardMove Mv(string key, string fromCol, int fromIdx, string toCol, int toIdx)
        => new(key, new FdyBoardPlace(fromCol, null, fromIdx), new FdyBoardPlace(toCol, null, toIdx), Array.Empty<string>(), Array.Empty<string>());

    [Fact]
    public void Appends_to_the_end_of_another_column()
        => Assert.Equal("todo:bd done:ca", Lanes(Apply(Cards, Mv("a", "todo", 0, "done", 1))));

    [Fact]
    public void Inserts_at_the_top_of_a_non_empty_column()
        => Assert.Equal("todo:ab done:dc", Lanes(Apply(Cards, Mv("d", "todo", 2, "done", 0))));

    [Fact]
    public void Moves_down_and_up_within_one_column()
    {
        Assert.Equal("todo:bda done:c", Lanes(Apply(Cards, Mv("a", "todo", 0, "todo", 2))));
        Assert.Equal("todo:dab done:c", Lanes(Apply(Cards, Mv("d", "todo", 2, "todo", 0))));
    }

    [Fact]
    public void Into_an_empty_column()
    {
        var two = new List<Card> { new("a", "todo"), new("b", "todo") };
        Assert.Equal("todo:a done:b", Lanes(Apply(two, Mv("b", "todo", 1, "done", 0))));
    }

    [Fact]
    public void Calls_withColumn_only_when_the_column_changes_and_never_mutates_its_input()
    {
        int calls = 0;
        Func<Card, string, Card> counted = (c, col) => { calls++; return c with { Col = col }; };
        IReadOnlyList<Card> same = Apply(Cards, Mv("a", "todo", 0, "todo", 1), counted);
        Assert.Equal(0, calls);
        Assert.Same(Cards[0], same.First(c => c.Id == "a"));
        Apply(Cards, Mv("a", "todo", 0, "done", 0), counted);
        Assert.Equal(1, calls);
        Assert.Equal("todo:abd done:c", Lanes(Cards));
    }

    [Fact]
    public void An_unknown_key_is_an_ArgumentException_that_names_it()
    {
        ArgumentException e = Assert.Throws<ArgumentException>(() => Apply(Cards, Mv("zz", "todo", 0, "done", 0)));
        Assert.Contains("\"zz\"", e.Message);
    }

    [Fact]
    public void Value_equal_cards_do_not_collide()
    {
        // Two records equal by value but sharing a key would break an IndexOf-based insert; the key
        // lookup finds the first, and the insert point must still be the destination's index 1 (Equals-based IndexOf would land at 0).
        var list = new List<Card> { new("x", "todo"), new("y", "done"), new("y", "done"), new("y", "done") };
        IReadOnlyList<Card> r = Apply(list, Mv("x", "todo", 0, "done", 1));
        Assert.Equal(new[] { "y", "x", "y", "y" }, r.Select(c => c.Id));
    }

    [Fact]
    public void A_negative_index_appends_like_the_JS_adapters()
        => Assert.Equal("todo:bd done:ca", Lanes(Apply(Cards, Mv("a", "todo", 0, "done", -1))));

    // ---- swimlanes (3.31.0) ----
    private sealed record LCard(string Key, string Column, string? Lane);

    private static string Ids(IEnumerable<LCard> list) => string.Join(" ", list.Select(c => $"{c.Key}:{c.Column}/{c.Lane ?? "-"}"));

    private static FdyBoardMove LMv(string key, string? fromLane, string toColumn, string? toLane, int toIdx)
        => new(key, new FdyBoardPlace("", fromLane, 0), new FdyBoardPlace(toColumn, toLane, toIdx), Array.Empty<string>(), Array.Empty<string>());

    private static IReadOnlyList<LCard> ApplyLanes(IReadOnlyList<LCard> cards, FdyBoardMove move,
        Func<LCard, string, LCard>? withColumn = null)
        => FdyBoard.ApplyMove(cards, move, c => c.Key, c => c.Column, withColumn ?? ((c, col) => c with { Column = col }),
            c => c.Lane, (c, lane) => c with { Lane = lane });

    [Fact]
    public void Lanes_index_is_relative_to_the_destination_cell()
    {
        var list = new List<LCard> { new("a", "antre", "budi"), new("b", "antre", "sari"), new("c", "antre", "budi"), new("d", "kerja", "budi") };
        Assert.Equal("a:antre/budi b:antre/sari d:antre/budi c:antre/budi", Ids(ApplyLanes(list, LMv("d", "budi", "antre", "budi", 1))));
    }

    [Fact]
    public void Lanes_a_lane_change_within_one_column_calls_withLane_only()
    {
        int cols = 0;
        var list = new List<LCard> { new("a", "antre", "budi"), new("b", "antre", "sari") };
        IReadOnlyList<LCard> r = ApplyLanes(list, LMv("a", "budi", "antre", "sari", 1), (c, col) => { cols++; return c with { Column = col }; });
        Assert.Equal("b:antre/sari a:antre/sari", Ids(r));
        Assert.Equal(0, cols);
    }

    [Fact]
    public void Lanes_unassigned_is_null_both_ways()
    {
        var list = new List<LCard> { new("a", "antre", null), new("b", "antre", "budi") };
        Assert.Equal("b:antre/- a:antre/-", Ids(ApplyLanes(list, LMv("b", "budi", "antre", null, 0))));
    }

    [Theory]
    [InlineData("budi", "sari")]
    [InlineData("budi", "budi")]
    [InlineData(null, "sari")]
    [InlineData("budi", null)]
    public void Lanes_the_old_overload_throws_when_the_move_has_a_lane(string? fromLane, string? toLane)
    {
        ArgumentException e = Assert.Throws<ArgumentException>(() =>
            FdyBoard.ApplyMove(Cards, new FdyBoardMove("a", new FdyBoardPlace("todo", fromLane, 0), new FdyBoardPlace("done", toLane, 0),
                Array.Empty<string>(), Array.Empty<string>()), c => c.Id, c => c.Col, (c, col) => c with { Col = col }));
        Assert.Contains("\"a\"", e.Message);
        Assert.Contains("laneOf is required", e.Message);
    }

    [Fact]
    public void Lanes_the_old_overload_reports_an_unknown_key_before_the_lane_check()
    {
        ArgumentException e = Assert.Throws<ArgumentException>(() =>
            FdyBoard.ApplyMove(Cards, new FdyBoardMove("zz", new FdyBoardPlace("todo", "budi", 0), new FdyBoardPlace("done", "sari", 0),
                Array.Empty<string>(), Array.Empty<string>()), c => c.Id, c => c.Col, (c, col) => c with { Col = col }));
        Assert.Contains("no card has the key \"zz\"", e.Message);
    }

    [Fact]
    public void Lanes_a_card_moves_from_the_unassigned_row_into_a_named_lane()
    {
        var list = new List<LCard> { new("u", "antre", null), new("s1", "antre", "sari"), new("s2", "antre", "sari") };
        Assert.Equal("s1:antre/sari u:antre/sari s2:antre/sari", Ids(ApplyLanes(list, LMv("u", null, "antre", "sari", 1))));
    }

    [Fact]
    public void Lanes_a_card_whose_laneOf_is_null_is_unassigned_when_it_leaves_the_lane_row()
    {
        var list = new List<LCard> { new("x", "antre", null), new("s1", "antre", "sari"), new("s2", "antre", "sari") };
        Assert.Equal("s1:antre/sari x:antre/sari s2:antre/sari", Ids(ApplyLanes(list, LMv("x", null, "antre", "sari", 1))));
    }

    [Fact]
    public void Lanes_withLane_runs_only_on_a_lane_change()
    {
        int calls = 0;
        Func<LCard, string?, LCard> spy = (c, lane) => { calls++; return c with { Lane = lane }; };
        var list = new List<LCard> { new("a", "antre", "budi"), new("b", "kerja", "budi") };
        FdyBoard.ApplyMove(list, LMv("a", "budi", "kerja", "budi", 0), c => c.Key, c => c.Column, (c, col) => c with { Column = col }, c => c.Lane, spy);
        Assert.Equal(0, calls);
        FdyBoard.ApplyMove(list, LMv("a", "budi", "antre", "sari", 0), c => c.Key, c => c.Column, (c, col) => c with { Column = col }, c => c.Lane, spy);
        Assert.Equal(1, calls);
    }

    [Fact]
    public void Lanes_a_3_30_call_without_lanes_is_unchanged()
        => Assert.Equal("todo:bd done:ca", Lanes(Apply(Cards, Mv("a", "todo", 0, "done", 1))));
}
