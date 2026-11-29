using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>The board's event details as FreedayBlazor.boardOn forwards them, bound with Blazor's web defaults.</summary>
public class FdyBoardTests
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    [Fact]
    public void Binds_a_move()
    {
        const string json = """{"key":"a","from":{"column":"antre","lane":null,"index":0},"to":{"column":"selesai","lane":null,"index":0},"order":["a"],"fromOrder":["b"]}""";
        var move = JsonSerializer.Deserialize<FdyBoardMove>(json, Web)!;
        Assert.Equal("a", move.Key);
        Assert.Equal("antre", move.From.Column);
        Assert.Null(move.To.Lane);
        Assert.Equal(new[] { "b" }, move.FromOrder);
    }

    [Fact]
    public void Binds_open_and_add_with_a_null_title()
    {
        var open = JsonSerializer.Deserialize<FdyBoardOpen>("""{"key":"b","column":"antre","lane":null}""", Web)!;
        var add = JsonSerializer.Deserialize<FdyBoardAdd>("""{"column":"selesai","lane":null,"title":null}""", Web)!;
        Assert.Equal("b", open.Key);
        Assert.Null(add.Title);
    }

    [Fact]
    public void Binds_a_lane_and_a_typed_title()
    {
        var add = JsonSerializer.Deserialize<FdyBoardAdd>("""{"column":"antre","lane":"vip","title":"Oil change"}""", Web)!;
        Assert.Equal("vip", add.Lane);
        Assert.Equal("Oil change", add.Title);
    }
}
