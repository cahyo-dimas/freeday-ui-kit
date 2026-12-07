using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// <c>FdyDatepicker</c> answers with a day; a month is <c>FdyMonthpicker</c>. The datepicker has no
/// month switch: no <c>Mode</c> parameter, no <c>FdyDatepickerMode</c> enum, and no <c>data-mode</c>
/// on the seed the enhancer reads.
/// </summary>
public class FdyDatepickerSeedTests : BunitContext
{
    public FdyDatepickerSeedTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.on", _ => true).SetResult(1);
    }

    [Fact]
    public void Mode_and_its_enum_are_gone()
    {
        Assert.Null(typeof(FdyDatepicker).GetProperty("Mode"));
        Assert.Null(typeof(FdyDatepicker).Assembly.GetType("Freeday.Blazor.FdyDatepickerMode"));
    }

    [Fact]
    public void The_seed_carries_no_data_mode()
    {
        var seed = Render<FdyDatepicker>(p => p.Add(c => c.Value, "2026-10-21"))
            .Find("[data-fdy-datepicker]");

        Assert.False(seed.HasAttribute("data-mode"));
        Assert.Equal("2026-10-21", seed.GetAttribute("data-value"));
    }
}
