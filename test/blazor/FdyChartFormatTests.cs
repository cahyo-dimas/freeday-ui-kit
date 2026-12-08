using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// <c>Format="count"</c> reaches the element as <c>data-fdy-format</c>, where the chart enhancer
/// reads it (#151).
/// </summary>
public class FdyChartFormatTests : BunitContext
{
    public FdyChartFormatTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
    }

    [Fact]
    public void Count_format_renders_the_attribute()
    {
        var cut = Render<FdyChart>(p => p
            .Add(c => c.Type, "line")
            .Add(c => c.Values, new[] { 0d, 1d, 0d })
            .Add(c => c.Format, "count"));

        Assert.Equal("count", cut.Find("[data-fdy-chart]").GetAttribute("data-fdy-format"));
    }
}
