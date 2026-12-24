namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>Steps that must wait for the next render to reach the DOM (a focus move, a scroll), run from
/// the owner's OnAfterRenderAsync. Blazor's counterpart of Vue's nextTick.</summary>
public sealed class AfterRender
{
    private readonly List<Func<Task>> _steps = new();

    public void Add(Func<Task> step) => _steps.Add(step);

    /// <summary>Run the steps queued before this render, in order. A step queued while they run waits for
    /// the render after.</summary>
    public async Task RunAsync()
    {
        if (_steps.Count == 0) return;
        List<Func<Task>> now = _steps.ToList();
        _steps.Clear();
        foreach (Func<Task> step in now) await step();
    }
}
