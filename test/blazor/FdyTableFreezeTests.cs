using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// <c>Nowrap</c> and <c>Freeze</c> on <see cref="FdyTableColumn{TRow}"/> (4.8.0): a nowrap column carries
/// <c>fdy-table__nowrap</c> on its header and cells; a leading run of frozen columns carries the kit's
/// frozen-column classes, the table <c>fdy-table--sticky</c>, and each later frozen column the summed
/// measured widths of the ones before it. A frozen column after a plain one throws, naming the column.
/// </summary>
public class FdyTableFreezeTests : BunitContext
{
    private sealed record Row(string Date, string No, string Desc);

    private static readonly Row[] Rows = { new("01/12/2026", "JV-2026-0004", "Cash sales"), new("02/12/2026", "JV-2026-0005", "Petty cash") };

    private static FdyTableColumn<Row> Col(string key, bool freeze, bool nowrap) =>
        new() { Key = key, Label = key, Freeze = freeze, Nowrap = nowrap };

    public FdyTableFreezeTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
    }

    private IRenderedComponent<FdyTable<Row>> RenderTable(IReadOnlyList<FdyTableColumn<Row>> columns) =>
        Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, columns)
            .Add(c => c.Rows, Rows)
            .Add(c => c.RowKey, r => r.No));

    /// <summary>Column <paramref name="index"/>'s header cell, then its cell in every body row.</summary>
    private static IEnumerable<AngleSharp.Dom.IElement> ColumnCells(IRenderedComponent<FdyTable<Row>> cut, int index) =>
        cut.FindAll("thead th").Skip(index).Take(1)
            .Concat(cut.FindAll("tbody tr").Select(r => r.Children[index]));

    [Fact]
    public void Nowrap_puts_the_class_on_the_header_and_every_cell_of_that_column_only()
    {
        var cut = RenderTable(new[] { Col("date", false, false), Col("no", false, true) });

        Assert.All(ColumnCells(cut, 1), c => Assert.Contains("fdy-table__nowrap", c.ClassList));
        Assert.All(ColumnCells(cut, 0), c => Assert.DoesNotContain("fdy-table__nowrap", c.ClassList));
    }

    [Fact]
    public void Freeze_marks_a_leading_run_and_the_edge_on_its_last_column()
    {
        var cut = RenderTable(new[] { Col("date", true, true), Col("no", true, true), Col("desc", false, false) });

        Assert.Contains("fdy-table--sticky", cut.Find("table").ClassList);
        Assert.All(ColumnCells(cut, 0), c =>
        {
            Assert.Contains("fdy-table__freeze", c.ClassList);
            Assert.DoesNotContain("fdy-table__freeze--edge", c.ClassList);
        });
        Assert.All(ColumnCells(cut, 1), c =>
        {
            Assert.Contains("fdy-table__freeze", c.ClassList);
            Assert.Contains("fdy-table__freeze--edge", c.ClassList);
        });
        Assert.All(ColumnCells(cut, 2), c => Assert.DoesNotContain("fdy-table__freeze", c.ClassList));
        JSInterop.VerifyInvoke("FreedayBlazor.freezeOn");
    }

    [Fact]
    public async Task Measured_widths_set_each_later_frozen_column_offset()
    {
        var cut = RenderTable(new[] { Col("date", true, false), Col("no", true, false), Col("desc", false, false) });

        await cut.InvokeAsync(() => cut.Instance.OnFreezeMeasured(new[] { 120.5, 96.0 }));

        Assert.All(ColumnCells(cut, 1), c => Assert.Contains("--fdy-freeze-left:120.5px", c.GetAttribute("style") ?? string.Empty));
        Assert.All(ColumnCells(cut, 0), c => Assert.DoesNotContain("--fdy-freeze-left", c.GetAttribute("style") ?? string.Empty));
        Assert.All(ColumnCells(cut, 2), c => Assert.DoesNotContain("--fdy-freeze-left", c.GetAttribute("style") ?? string.Empty));
    }

    [Fact]
    public void A_frozen_column_after_a_plain_one_throws_naming_it()
    {
        ArgumentException ex = Assert.Throws<ArgumentException>(() =>
            RenderTable(new[] { Col("date", false, false), Col("no", true, false) }));

        Assert.Contains("\"no\"", ex.Message);
        Assert.Contains("Freeze", ex.Message);
    }

    [Fact]
    public void Without_Freeze_or_Nowrap_the_table_renders_as_before()
    {
        var cut = RenderTable(new[] { Col("date", false, false), Col("no", false, false) });

        Assert.DoesNotContain("fdy-table--sticky", cut.Find("table").ClassList);
        Assert.Empty(cut.FindAll(".fdy-table__freeze, .fdy-table__nowrap"));
        Assert.DoesNotContain(JSInterop.Invocations, i => i.Identifier == "FreedayBlazor.freezeOn");
    }

    [Fact]
    public async Task A_table_disposed_while_freezeOn_is_in_flight_stops_the_observer_when_the_token_arrives()
    {
        JSRuntimeInvocationHandler<int> freezeOn = JSInterop.Setup<int>("FreedayBlazor.freezeOn", _ => true);
        JSInterop.SetupVoid("FreedayBlazor.off", _ => true).SetVoidResult();
        var cut = RenderTable(new[] { Col("date", true, false), Col("desc", false, false) });
        Assert.Single(JSInterop.Invocations, i => i.Identifier == "FreedayBlazor.freezeOn");

        await cut.Instance.DisposeAsync();
        freezeOn.SetResult(7);
        await Task.Delay(50);

        JSRuntimeInvocation off = Assert.Single(JSInterop.Invocations, i => i.Identifier == "FreedayBlazor.off");
        Assert.Equal(7, Assert.Single(off.Arguments));
    }
}
