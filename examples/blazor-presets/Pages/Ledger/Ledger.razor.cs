using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>The ledger preset's page. Layout tier comes from wwwroot/ledger/layout.js.</summary>
public partial class Ledger : ComponentBase, IAsyncDisposable
{
    [Inject] private IJSRuntime JS { get; set; } = default!;

    private DotNetObjectReference<Ledger>? _self;
    private IJSObjectReference? _layout;
    private bool _phone;
    private bool _wide;

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (!firstRender) return;
        _self = DotNetObjectReference.Create(this);
        _layout = await JS.InvokeAsync<IJSObjectReference>("ledgerLayout.watch", _self);
    }

    /// <summary>Called by layout.js at once and whenever the viewport crosses a tier.</summary>
    [JSInvokable]
    public void OnLayout(bool phone, bool wide)
    {
        _phone = phone;
        _wide = wide;
        StateHasChanged();
    }

    public async ValueTask DisposeAsync()
    {
        if (_layout is not null)
        {
            await _layout.InvokeVoidAsync("dispose");
            await _layout.DisposeAsync();
        }
        _self?.Dispose();
    }
}
