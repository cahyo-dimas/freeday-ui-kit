using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// Only an activatable row answers the pointer by default (#16), so a plain table carries no hover
/// modifier. <c>HoverAll</c> reaches the table as the class that tints every row again.
/// </summary>
public class FdyTableHoverTests : BunitContext
{
    private sealed record Row(int Id);

    private static readonly IReadOnlyList<FdyTableColumn<Row>> Columns = new[]
    {
        new FdyTableColumn<Row> { Key = "id", Label = "Id", Value = r => r.Id },
    };

    public FdyTableHoverTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
    }

    [Fact]
    public void HoverAll_adds_the_modifier()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, new[] { new Row(1) })
            .Add(c => c.RowKey, r => r.Id)
            .Add(c => c.HoverAll, true));

        Assert.Contains("fdy-table--hover-all", cut.Find("table").ClassList);
    }

    [Fact]
    public void Without_it_the_table_carries_no_hover_modifier()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, new[] { new Row(1) })
            .Add(c => c.RowKey, r => r.Id));

        Assert.DoesNotContain("fdy-table--hover-all", cut.Find("table").ClassList);
        Assert.DoesNotContain("fdy-table--hover-actionable", cut.Find("table").ClassList);
    }
}
