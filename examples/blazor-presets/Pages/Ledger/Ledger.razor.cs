using Freeday.Blazor;
using Microsoft.AspNetCore.Components;
using Microsoft.AspNetCore.Components.Rendering;
using Microsoft.AspNetCore.Components.Routing;
using Microsoft.AspNetCore.Components.Web;
using Microsoft.JSInterop;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>
/// The ledger preset's page. The layout tier comes from wwwroot/ledger/layout.js; the focus moves that need a
/// register row (the table component's markup) go through wwwroot/ledger/focus.js. The read side comes first,
/// then the write side.
/// </summary>
public partial class Ledger : ComponentBase, IAsyncDisposable
{
    [Inject] private IJSRuntime JS { get; set; } = default!;
    [Inject] private NavigationManager Nav { get; set; } = default!;

    private enum LoadStatus { Loading, Error, Ready }
    private enum LedgerView { Ledger, Elsewhere }
    private enum StateAction { Retry, New, ClearFilters }
    private sealed record NavItem(string Hash, string Label, LedgerIcon Icon);
    /// <summary>What #register-state holds instead of the register.</summary>
    private sealed record StateBox(string ClassName, LedgerIcon Icon, string Title, string Text, StateAction Action, string Label);
    /// <summary>One opening of the journal form. Seq keys the form, so every opening gets a fresh one.</summary>
    private sealed record FormAsk(int Seq, bool Open, JournalFormMode Mode, Journal? Source);
    private sealed record ReverseAsk(int Seq, bool Open, Journal? Source);

    private static readonly IReadOnlyList<NavItem> NavItems = new NavItem[]
    {
        new("#buku-besar", "Buku besar", LedgerIcon.BookOpen), new("#akun", "Akun", LedgerIcon.ListTree),
        new("#laporan", "Laporan", LedgerIcon.ChartColumn), new("#periode", "Periode", LedgerIcon.Calendar),
    };
    /// <summary>The destinations outside this example; any other hash (the skip link's #main too) is the ledger.</summary>
    private static readonly IReadOnlyList<string> Outside = new[] { "#akun", "#laporan", "#periode" };
    private static readonly IReadOnlyList<JournalStatus> Statuses = new[] { JournalStatus.Draft, JournalStatus.Posted, JournalStatus.Reversed };

    private LedgerData _data = default!;
    private DotNetObjectReference<Ledger>? _self;
    private IJSObjectReference? _layout;
    private bool _phone;
    private bool _wide;
    private readonly AfterRender _after = new();

    /* ---- Read side: load, filters, selection, layout, navigation ------------------------------------- */

    private string _period = LedgerData.DefaultPeriod;
    private string _account = LedgerData.DefaultAccount;
    private string _query = string.Empty;
    private IReadOnlyList<JournalStatus> _statuses = Array.Empty<JournalStatus>();
    /// <summary>The journal whose detail is open, kept while its drawer is closed: it is still the selection.</summary>
    private string? _current;
    private bool _drawerOpen;
    /// <summary>The location hash: it picks the view and the current nav item.</summary>
    private string _hash = string.Empty;
    private LoadStatus _load = LoadStatus.Loading;
    /// <summary>The last register that arrived. While a load runs (or after it failed) the open journal keeps
    /// its detail from it; the answer decides what follows.</summary>
    private Register? _lastReady;
    private CancellationTokenSource? _loadCts;
    /// <summary>The lookup of the reversal link being followed.</summary>
    private CancellationTokenSource? _following;
    private IReadOnlyList<FdyTableColumn<RegisterRow>> _columnsFull = Array.Empty<FdyTableColumn<RegisterRow>>();
    private IReadOnlyList<FdyTableColumn<RegisterRow>> _columnsFiltered = Array.Empty<FdyTableColumn<RegisterRow>>();
    private ElementReference _searchRef;

    /// <summary>The register that is shown and ready: the one an action acts on.</summary>
    private Register? Ready => _load == LoadStatus.Ready ? _lastReady : null;
    private LedgerView View => Outside.Contains(_hash) ? LedgerView.Elsewhere : LedgerView.Ledger;
    private string Active => View == LedgerView.Ledger ? "#buku-besar" : _hash;
    private string RegisterTitle => LedgerAccounts.TextOf(LedgerData.AccountOf(_account));
    private bool Narrowed => LedgerRules.Filtering(_query, _statuses);
    private IReadOnlyList<RegisterRow> AllRows =>
        Ready is Register r ? LedgerRules.RegisterRows(r, LedgerData.AccountOf(r.Account)) : Array.Empty<RegisterRow>();
    private IReadOnlyList<RegisterRow> ShownRows => AllRows.Where(r => LedgerRules.Matches(r, _query, _statuses)).ToList();
    private Journal? DetailJournal => _current is null ? null : _lastReady?.Journals.FirstOrDefault(j => j.Number == _current);

    /// <summary>The box #register-state holds instead of the register, or null while the register shows. An
    /// error is never the empty state, and it is shown, not logged.</summary>
    private StateBox? Box
    {
        get
        {
            if (_load == LoadStatus.Error)
                return new StateBox("fdy-state fdy-state--danger", LedgerIcon.CloudOff, "Transaksi gagal dimuat", "Periksa koneksi, lalu coba lagi.", StateAction.Retry, "Coba lagi");
            if (Ready is null) return null;
            if (AllRows.Count == 0)
                return new StateBox("fdy-state", LedgerIcon.Inbox, $"Belum ada transaksi di {LedgerData.PeriodOf(_period).Label}", string.Empty, StateAction.New, "Jurnal baru");
            if (ShownRows.Count == 0)
                return new StateBox("fdy-state", LedgerIcon.SearchX, "Tidak ada transaksi yang cocok", string.Empty, StateAction.ClearFilters, "Hapus filter");
            return null;
        }
    }

    protected override void OnInitialized()
    {
        _data = new LedgerData(new Uri(Nav.Uri));
        _hash = new Uri(Nav.Uri).Fragment;
        Nav.LocationChanged += OnLocationChanged;
        _columnsFull = Columns();
        _columnsFiltered = _columnsFull.Where(c => c.Key != "balance").ToList();
    }

    protected override async Task OnInitializedAsync() => await LoadAsync();

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (firstRender)
        {
            _self = DotNetObjectReference.Create(this);
            _layout = await JS.InvokeAsync<IJSObjectReference>("ledgerLayout.watch", _self);
        }
        await _after.RunAsync();
    }

    /// <summary>Called by layout.js at once and whenever the viewport crosses a tier. From 1280 the detail is a
    /// pane, so an open drawer goes.</summary>
    [JSInvokable]
    public void OnLayout(bool phone, bool wide)
    {
        _phone = phone;
        _wide = wide;
        if (wide) _drawerOpen = false;
        StateHasChanged();
    }

    /* Every column. The running balance leaves the table while a filter is on (_columnsFiltered): it would
       read as the account's balance. */
    private IReadOnlyList<FdyTableColumn<RegisterRow>> Columns()
    {
        List<FdyTableColumn<RegisterRow>> columns = new()
        {
            new() { Key = "date", Label = "Tanggal", Nowrap = true, Freeze = true, Value = r => LedgerRules.FormatDate(r.Journal.Date) },
            new() { Key = "number", Label = "No.", Mono = true, Nowrap = true, Freeze = true, Value = r => r.Journal.Number },
            new() { Key = "description", Label = "Keterangan", Value = r => r.Journal.Description },
            new() { Key = "debit", Label = "Debit (Rp)", Align = FdyColumnAlign.Right, Mono = true, Value = r => LedgerRules.FormatSide(r.Debit) },
            new() { Key = "credit", Label = "Kredit (Rp)", Align = FdyColumnAlign.Right, Mono = true, Value = r => LedgerRules.FormatSide(r.Credit) },
        };
        columns.Add(new() { Key = "balance", Label = "Saldo (Rp)", Align = FdyColumnAlign.Right, Mono = true, Value = BalanceText });
        columns.Add(new() { Key = "status", Label = "Status", Value = r => LedgerRules.StatusLabel(r.Journal.Status), Cell = StatusCell });
        columns.Add(new() { Key = "actions", Label = "Aksi", LabelHidden = true, Value = _ => string.Empty, Cell = ActionsCell });
        return columns;
    }

    /* The cells FdyTable cannot render from text: the status badge, and the row's menu. The row is
       activatable, so a click or a key on its menu stops at the wrapper and does not also open the row. */
    private static RenderFragment<RegisterRow> StatusCell => row => (RenderTreeBuilder b) =>
    {
        b.OpenElement(0, "span");
        b.AddAttribute(1, "class", LedgerRules.Badge(row.Journal.Status));
        b.AddContent(2, LedgerRules.StatusLabel(row.Journal.Status));
        b.CloseElement();
    };

    private RenderFragment<RegisterRow> ActionsCell => row => (RenderTreeBuilder b) =>
    {
        string number = row.Journal.Number;
        b.OpenElement(0, "div");
        b.AddEventStopPropagationAttribute(1, "onclick", true);
        b.AddEventStopPropagationAttribute(2, "onkeydown", true);
        b.OpenComponent<FdyMenu>(3);
        b.AddComponentParameter(4, nameof(FdyMenu.Items), LedgerActions.MenuItems(row.Journal));
        b.AddComponentParameter(5, nameof(FdyMenu.Open), _menuFor == number);
        b.AddComponentParameter(6, nameof(FdyMenu.OpenChanged), EventCallback.Factory.Create<bool>(this, (bool open) => OnMenuOpen(number, open)));
        b.AddComponentParameter(7, nameof(FdyMenu.OnSelect), EventCallback.Factory.Create<string>(this, (string key) => OnMenuSelectAsync(number, key)));
        b.AddComponentParameter(8, nameof(FdyMenu.Align), "end");
        b.AddComponentParameter(9, nameof(FdyMenu.TriggerClass), "fdy-btn fdy-btn--ghost fdy-btn--sm fdy-btn--icon");
        b.AddComponentParameter(10, nameof(FdyMenu.TriggerLabel), $"Aksi untuk {number}");
        b.AddComponentParameter(11, nameof(FdyMenu.TriggerDisabled), _pending is not null || _load != LoadStatus.Ready);
        b.AddComponentParameter(12, nameof(FdyMenu.TriggerContent), (RenderFragment)((RenderTreeBuilder t) => t.AddContent(0, "\u22EF")));
        b.CloseComponent();
        b.CloseElement();
    };

    /// <summary>The open journal's detail, in the pane from 1280 and in the drawer below that.</summary>
    private RenderFragment Detail => (RenderTreeBuilder b) =>
    {
        b.OpenComponent<LedgerDetail>(0);
        b.AddComponentParameter(1, nameof(LedgerDetail.Journal), DetailJournal);
        b.AddComponentParameter(2, nameof(LedgerDetail.Pending), _pending);
        b.AddComponentParameter(3, nameof(LedgerDetail.Waiting), _load != LoadStatus.Ready);
        b.AddComponentParameter(4, nameof(LedgerDetail.OnAction), EventCallback.Factory.Create<DetailAction>(this, OnDetailActionAsync));
        b.CloseComponent();
    };

    private static string BalanceText(RegisterRow r) => r.Balance is long b ? LedgerRules.FormatAmount(b) : "—";
    private static object RowKeyOf(RegisterRow r) => r.Journal.Number;
    private static string StatusKey(JournalStatus s) => s switch
    {
        JournalStatus.Draft => "draft", JournalStatus.Posted => "posted", JournalStatus.Reversed => "reversed",
        _ => throw new ArgumentOutOfRangeException(nameof(s), s, "unknown journal status"),
    };
    private static string StateActionKey(StateAction a) => a switch
    {
        StateAction.Retry => "retry", StateAction.New => "new", StateAction.ClearFilters => "clear-filters",
        _ => throw new ArgumentOutOfRangeException(nameof(a), a, "unknown state action"),
    };

    /// <summary>A summary figure: from the register when it is ready, a dash while it loads.</summary>
    private string Figure(Func<Totals, long> pick)
    {
        if (Ready is not Register r) return "—";
        return LedgerRules.FormatAmount(pick(LedgerRules.TotalsOf(r.Opening, AllRows, ShownRows)));
    }

    /// <summary>Load the register of the period and account now chosen, superseding a load still running. True
    /// when this load's answer (the register, or the error state) is the one shown; false when a newer load
    /// replaced it, whose answer then counts instead.</summary>
    private async Task<bool> LoadAsync()
    {
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        CancellationTokenSource cts = new();
        _loadCts = cts;
        _load = LoadStatus.Loading;
        StateHasChanged();
        try
        {
            Register answer = await _data.LoadRegisterAsync(_period, _account, cts.Token);
            if (_loadCts != cts) return false;
            _lastReady = answer;
            _load = LoadStatus.Ready;
        }
        catch (OperationCanceledException) when (cts.IsCancellationRequested)
        {
            return false;
        }
        catch (HttpRequestException)
        {
            /* The sample's failed load is the error state; a replaced load's failure is dropped with its answer. */
            if (_loadCts != cts) return false;
            _load = LoadStatus.Error;
        }
        StateHasChanged();
        return true;
    }

    /* A new period or account is a new register: nothing in it is selected yet. */
    private async Task OnPeriodAsync(string? value)
    {
        if (string.IsNullOrEmpty(value)) throw new InvalidOperationException("Ledger: the period picker reported no month");
        _period = value;
        _current = null;
        await LoadAsync();
    }

    private async Task OnAccountAsync(Account? account)
    {
        if (account is null) throw new InvalidOperationException("Ledger: the account picker cannot be cleared, yet it reported no account");
        _account = account.Code;
        _current = null;
        await LoadAsync();
    }

    private void OnSearch(ChangeEventArgs e) =>
        _query = e.Value as string ?? throw new InvalidOperationException("Ledger: the search input reported no text");

    private void ToggleStatus(JournalStatus s) =>
        _statuses = _statuses.Contains(s) ? _statuses.Where(x => x != s).ToList() : _statuses.Append(s).ToList();

    private async Task ClearFiltersAsync()
    {
        _query = string.Empty;
        _statuses = Array.Empty<JournalStatus>();
        await _searchRef.FocusAsync();
    }

    /// <summary>Open journal <paramref name="number"/>: mark its row and fill the detail; below 1280 also open
    /// the drawer and move focus to its title. <paramref name="openerNumber"/> names the row that opened the
    /// drawer (null for a link between a journal and its reversal). An open drawer keeps its opener.</summary>
    private async Task SelectAsync(string number, string? openerNumber)
    {
        _current = number;
        if (!_wide)
        {
            if (!_drawerOpen)
            {
                if (openerNumber is null) await JS.InvokeVoidAsync("ledgerFocus.dropOpener");
                else await JS.InvokeVoidAsync("ledgerFocus.keepOpener", openerNumber);
                _drawerOpen = true;
            }
            _after.Add(async () => await JS.InvokeVoidAsync("ledgerFocus.title"));
        }
        StateHasChanged();
    }

    private Task OnRowActivateAsync(RegisterRow r) => SelectAsync(r.Journal.Number, r.Journal.Number);

    /// <summary>The drawer closed (Escape, ×, backdrop) or is closed. Focus returns to the open journal's row:
    /// an action taken in the drawer reloads the register, so that row may be a new element; failing that the
    /// opener, failing that #main. The journal stays the selection.</summary>
    private void CloseDrawer()
    {
        _drawerOpen = false;
        _after.Add(async () => await JS.InvokeVoidAsync("ledgerFocus.afterDrawer", _current));
        StateHasChanged();
    }

    /// <summary>This page's address relative to the base, with <paramref name="hash"/> in place of its own.</summary>
    private string HrefOf(string hash) => Nav.ToBaseRelativePath(Nav.Uri).Split('#')[0] + hash;

    /// <summary>Show the view <paramref name="hash"/> names. A change of view moves focus to #main, so the reader
    /// starts at the top of what replaced the page.</summary>
    private void ShowView(string hash)
    {
        LedgerView was = View;
        _hash = hash;
        if (View != was) _after.Add(async () => await JS.InvokeVoidAsync("ledgerFocus.main"));
    }

    /* Blazor keeps a link to this page's own hash on the page without telling .NET, so the nav links show
       their view on click; LocationChanged covers back and forward. */
    private void OnLocationChanged(object? sender, LocationChangedEventArgs e) => _ = ShowLocationAsync(e.Location);

    /// <summary>Show the view of <paramref name="location"/> on the renderer's context. The event cannot await
    /// this, so a failure goes to the renderer, as an event handler's would.</summary>
    private async Task ShowLocationAsync(string location)
    {
        try
        {
            await InvokeAsync(() =>
            {
                ShowView(new Uri(location).Fragment);
                StateHasChanged();
            });
        }
        catch (Exception err)
        {
            await DispatchExceptionAsync(err);
        }
    }

    private void BackToLedger()
    {
        Nav.NavigateTo(HrefOf("#buku-besar"));
        ShowView("#buku-besar");
    }

    private async Task SkipToMainAsync() => await JS.InvokeVoidAsync("ledgerFocus.main");

    private async Task OnStateActionAsync(StateAction action)
    {
        switch (action)
        {
            case StateAction.ClearFilters:
                await ClearFiltersAsync();
                return;
            case StateAction.New:
                OpenNewForm();
                return;
            case StateAction.Retry:
                await LoadAsync();
                _after.Add(async () => await JS.InvokeVoidAsync("ledgerFocus.main"));
                StateHasChanged();
                return;
            default:
                throw new ArgumentOutOfRangeException(nameof(action), action, "Ledger: unknown state action");
        }
    }

    /* ---- Write side: the journal form, posting, deleting, reversing (spec §7.3 to §7.7) -------------- */

    private FormAsk _formAsk = new(0, false, JournalFormMode.New, null);
    private ReverseAsk _reverseAsk = new(0, false, null);
    /// <summary>The detail action whose change is running: the other actions and the row menus wait for it.</summary>
    private DetailAction? _pending;
    private string? _menuFor;

    /// <summary>Journal <paramref name="number"/> in the register that is shown and ready.</summary>
    private Journal JournalNamed(string number) =>
        Ready?.Journals.FirstOrDefault(j => j.Number == number)
        ?? throw new InvalidOperationException($"Ledger: journal \"{number}\" is not in the register (load {_load})");

    private static string Linked(string from, string? number) =>
        number ?? throw new InvalidOperationException($"Ledger: {from} has no linked journal");

    private void OpenForm(JournalFormMode mode, Journal? source) => _formAsk = new FormAsk(_formAsk.Seq + 1, true, mode, source);
    private void OpenNewForm() => OpenForm(JournalFormMode.New, null);
    private void CloseForm() => _formAsk = _formAsk with { Open = false };
    private void OpenReverse(Journal source) => _reverseAsk = new ReverseAsk(_reverseAsk.Seq + 1, true, source);
    private void CloseReverse() => _reverseAsk = _reverseAsk with { Open = false };

    /// <summary>After a change: select <paramref name="number"/> (null: nothing) and reload. Once the register
    /// is back, the row comes into view, and focus moves back if the change took the focused element away. A
    /// journal the new register does not hold (another period, or no line on this account) is not shown.</summary>
    private async Task AfterChangeAsync(string? number)
    {
        _current = number;
        if (!await LoadAsync()) return;
        if (number is not null && Ready is Register r && !r.Journals.Any(j => j.Number == number))
        {
            await LeaveForMainAsync();
            return;
        }
        _after.Add(async () =>
        {
            if (await JS.InvokeAsync<bool>("ledgerFocus.reveal", number)) await RefocusAsync();
        });
        StateHasChanged();
    }

    /// <summary>The changed journal is not in the register shown: nothing is selected, the drawer closes, and
    /// focus goes to #main. The toast has already named the journal.</summary>
    private async Task LeaveForMainAsync()
    {
        _current = null;
        await JS.InvokeVoidAsync("ledgerFocus.dropOpener");
        /* CloseDrawer finds no row and no opener, so it focuses #main. */
        if (_drawerOpen)
        {
            CloseDrawer();
            return;
        }
        _after.Add(async () => await JS.InvokeVoidAsync("ledgerFocus.main"));
        StateHasChanged();
    }

    private async Task RefocusAsync()
    {
        if (_current is null)
        {
            if (_drawerOpen) CloseDrawer();
            else await JS.InvokeVoidAsync("ledgerFocus.main");
            return;
        }
        if (_drawerOpen || _wide) await JS.InvokeVoidAsync("ledgerFocus.titleOrRow", _current);
        else await JS.InvokeVoidAsync("ledgerFocus.rowOrMain", _current);
    }

    private async Task PostAsync(string number)
    {
        Journal j = JournalNamed(number);
        if (!await LedgerFeedback.AskAsync(JS, LedgerFeedback.PostQuestion(j.Number, j.Lines))) return;
        _pending = DetailAction.Post;
        StateHasChanged();
        try
        {
            await _data.PostJournalAsync(j.Number);
        }
        catch (Exception err)
        {
            _pending = null;
            /* An event handler that throws is not rendered again, so the reset renders here. */
            StateHasChanged();
            await LedgerFeedback.ShowFailureAsync(JS, err);
            throw;
        }
        await LedgerFeedback.SucceedAsync(JS, $"{j.Number} diposting");
        /* The actions stay disabled through the toast: the journal shown is already changed. The reload starts
           in the same render that clears _pending, and its loading state keeps them disabled. */
        _pending = null;
        await AfterChangeAsync(j.Number);
    }

    private async Task DeleteAsync(string number)
    {
        Journal j = JournalNamed(number);
        ConfirmOptions question = new($"Hapus {j.Number}?", new[] { $"{j.Lines.Count} baris jurnal ikut terhapus" }, $"Hapus {j.Number}", "Batal", "danger");
        if (!await LedgerFeedback.AskAsync(JS, question)) return;
        _pending = DetailAction.Delete;
        StateHasChanged();
        try
        {
            await _data.DeleteJournalAsync(j.Number);
        }
        catch (Exception err)
        {
            _pending = null;
            /* An event handler that throws is not rendered again, so the reset renders here. */
            StateHasChanged();
            await LedgerFeedback.ShowFailureAsync(JS, err);
            throw;
        }
        await LedgerFeedback.SucceedAsync(JS, $"{j.Number} dihapus");
        /* The actions stay disabled through the toast: the journal shown is already changed. The reload starts
           in the same render that clears _pending, and its loading state keeps them disabled. */
        _pending = null;
        await AfterChangeAsync(null);
    }

    /// <summary>What each action does to journal <paramref name="number"/>, from the detail and from a row's
    /// menu alike (spec §7.3).</summary>
    private async Task RunActionAsync(DetailAction name, string number)
    {
        switch (name)
        {
            case DetailAction.Edit: OpenForm(JournalFormMode.Edit, JournalNamed(number)); break;
            case DetailAction.Copy: OpenForm(JournalFormMode.Copy, JournalNamed(number)); break;
            case DetailAction.Post: await PostAsync(number); break;
            case DetailAction.Delete: await DeleteAsync(number); break;
            case DetailAction.Reverse: OpenReverse(JournalNamed(number)); break;
            case DetailAction.OpenReversal: await FollowAsync(Linked(number, JournalNamed(number).ReversedBy)); break;
            case DetailAction.OpenOriginal: await FollowAsync(Linked(number, JournalNamed(number).ReversalOf)); break;
            default: throw new ArgumentOutOfRangeException(nameof(name), name, "Ledger: unknown action");
        }
        StateHasChanged();
    }

    /// <summary>A reversal link: open journal <paramref name="number"/>. In the register shown it is selected as
    /// a row is. Otherwise the register moves to that journal's period, on the same account (a journal and its
    /// reversal touch the same accounts), and the journal is selected once that register is back: its row
    /// current and in view, the pane or the drawer the link was in showing it, focus on its title.</summary>
    private async Task FollowAsync(string number)
    {
        if (Ready is Register shown && shown.Journals.Any(j => j.Number == number))
        {
            await SelectAsync(number, null);
            return;
        }
        _following?.Cancel();
        _following?.Dispose();
        CancellationTokenSource cts = new();
        _following = cts;
        string? from = _current;
        Journal found;
        try
        {
            found = await _data.FindJournalAsync(number, cts.Token);
        }
        catch (OperationCanceledException) when (cts.IsCancellationRequested)
        {
            return; /* a newer link was followed */
        }
        catch (Exception err) when (_following == cts)
        {
            _following = null;
            cts.Dispose();
            await LedgerFeedback.ShowFailureAsync(JS, err);
            throw;
        }
        if (_following != cts) return; /* a newer link was followed */
        _following = null;
        cts.Dispose();
        if (_current != from) return; /* the reader moved on while it was looked up */
        _period = found.Date[..7];
        await AfterChangeAsync(number);
    }

    private async Task OnDetailActionAsync(DetailAction name)
    {
        string number = _current ?? throw new InvalidOperationException($"Ledger: action {name} with no journal open");
        await RunActionAsync(name, number);
    }

    private void OnMenuOpen(string number, bool open)
    {
        if (open) _menuFor = number;
        else if (_menuFor == number) _menuFor = null;
    }

    /// <summary>A row menu item: select the row, and once the drawer (below 1280) is open, act as the detail
    /// would, so a confirmation opens over it.</summary>
    private async Task OnMenuSelectAsync(string number, string key)
    {
        DetailAction name = LedgerActions.Named(key);
        await SelectAsync(number, number);
        _after.Add(() => RunActionAsync(name, number));
        StateHasChanged();
    }

    private async Task OnSavedAsync(Journal j)
    {
        CloseForm();
        await AfterChangeAsync(j.Number);
    }

    /// <summary>The form kept a draft whose post failed: the register reloads to show it; the form stays open.</summary>
    private async Task OnKeptAsync() => await LoadAsync();

    private async Task OnReversedAsync(ReversalResult r)
    {
        CloseReverse();
        await AfterChangeAsync(r.Reversal.Number);
    }

    public async ValueTask DisposeAsync()
    {
        Nav.LocationChanged -= OnLocationChanged;
        _loadCts?.Cancel();
        _loadCts?.Dispose();
        _following?.Cancel();
        _following?.Dispose();
        if (_layout is not null)
        {
            await _layout.InvokeVoidAsync("dispose");
            await _layout.DisposeAsync();
        }
        _self?.Dispose();
    }
}
