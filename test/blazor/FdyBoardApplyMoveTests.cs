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
}
