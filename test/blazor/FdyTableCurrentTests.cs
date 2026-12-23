using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// <c>CurrentKey</c> marks the row whose detail is open beside the table (4.8.0): that row renders
/// <c>aria-current="true"</c>, and no other row carries the attribute at all.
/// </summary>
public class FdyTableCurrentTests : BunitContext
{
    private sealed record Row(int Id);

    private static readonly IReadOnlyList<FdyTableColumn<Row>> Columns = new[]
    {
        new FdyTableColumn<Row> { Key = "id", Label = "Id", Value = r => r.Id },
    };

    private static readonly Row[] Rows = { new(1), new(2), new(3) };

    public FdyTableCurrentTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
    }

    private static string?[] Marks(IRenderedComponent<FdyTable<Row>> cut) =>
        cut.FindAll("tbody tr").Select(r => r.GetAttribute("aria-current")).ToArray();

    [Fact]
    public void CurrentKey_marks_only_the_matching_row()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.Id)
            .Add(c => c.CurrentKey, 2));

        Assert.Equal(new string?[] { null, "true", null }, Marks(cut));
    }

    [Fact]
    public void Changing_CurrentKey_moves_the_mark()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.Id)
            .Add(c => c.CurrentKey, 2));

        cut.Render(p => p.Add(c => c.CurrentKey, 3));

        Assert.Equal(new string?[] { null, null, "true" }, Marks(cut));
    }

    [Fact]
    public void Without_CurrentKey_no_row_carries_the_attribute()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.Id));

        Assert.All(Marks(cut), m => Assert.Null(m));
    }
}
