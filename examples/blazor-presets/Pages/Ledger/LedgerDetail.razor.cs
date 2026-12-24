using Microsoft.AspNetCore.Components;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>The open journal's detail: in the pane beside the register from 1280px, in the drawer below.</summary>
public partial class LedgerDetail : ComponentBase
{
    /// <summary>The journal to show; null shows the "nothing selected" state.</summary>
    [Parameter, EditorRequired] public Journal? Journal { get; set; }
    /// <summary>The action whose change is running: its button shows the spinner, and every action waits.</summary>
    [Parameter, EditorRequired] public DetailAction? Pending { get; set; }
    /// <summary>The register is reloading (or its load failed): the journal shown is the previous answer's,
    /// so no action can run on it until the new one arrives.</summary>
    [Parameter, EditorRequired] public bool Waiting { get; set; }
    [Parameter, EditorRequired] public EventCallback<DetailAction> OnAction { get; set; }

    private sealed record Fact(string Term, string Value);

    private static IReadOnlyList<Fact> FactsOf(Journal j)
    {
        List<Fact> facts = new()
        {
            new Fact("Tanggal", LedgerRules.FormatDate(j.Date)),
            new Fact("Dibuat oleh", $"{j.CreatedBy}, {LedgerRules.FormatDateTime(j.CreatedAt)}"),
        };
        if (j.PostedAt is not null) facts.Add(new Fact("Diposting", LedgerRules.FormatDateTime(j.PostedAt)));
        return facts;
    }

    private static string AccountName(string code) => LedgerAccounts.TextOf(LedgerData.AccountOf(code));

    private static string? LinkOf(Journal j)
    {
        if (j.ReversedBy is not null) return $"Dibalik oleh {j.ReversedBy}";
        return j.ReversalOf is not null ? $"Membalik {j.ReversalOf}" : null;
    }

    private static string ActionClass(DetailAction action) => action switch
    {
        DetailAction.Post => "fdy-btn fdy-btn--sm",
        DetailAction.Delete => "fdy-btn fdy-btn--ghost fdy-btn--danger fdy-btn--sm",
        _ => "fdy-btn fdy-btn--ghost fdy-btn--sm",
    };
}
