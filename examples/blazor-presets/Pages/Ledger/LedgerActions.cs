using Freeday.Blazor;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>What a journal offers (spec §7.3). Its key is the detail button's data-action and the row menu
/// item's data-key, the same names as the other stacks.</summary>
public enum DetailAction { Edit, Post, Delete, Reverse, Copy, OpenReversal, OpenOriginal }

/// <summary>The actions of a journal by status, their keys and their labels. Pure.</summary>
public static class LedgerActions
{
    private static readonly IReadOnlyDictionary<DetailAction, string> Keys = new Dictionary<DetailAction, string>
    {
        [DetailAction.Edit] = "edit", [DetailAction.Post] = "post", [DetailAction.Delete] = "delete",
        [DetailAction.Reverse] = "reverse", [DetailAction.Copy] = "copy",
        [DetailAction.OpenReversal] = "open-reversal", [DetailAction.OpenOriginal] = "open-original",
    };
    private static readonly IReadOnlyDictionary<DetailAction, string> Labels = new Dictionary<DetailAction, string>
    {
        [DetailAction.Edit] = "Edit", [DetailAction.Post] = "Posting", [DetailAction.Delete] = "Hapus",
        [DetailAction.Reverse] = "Balik jurnal", [DetailAction.Copy] = "Salin sebagai baru",
        [DetailAction.OpenReversal] = "Buka jurnal pembalik", [DetailAction.OpenOriginal] = "Buka jurnal asal",
    };

    public static string KeyOf(DetailAction action) => Keys[action];
    public static string LabelOf(DetailAction action) => Labels[action];

    /// <summary>The actions of journal <paramref name="j"/>, in display order. A reversal is never reversed:
    /// undoing one is a new journal, which "Salin sebagai baru" starts.</summary>
    public static IReadOnlyList<DetailAction> ActionsOf(Journal j) => j.Status switch
    {
        JournalStatus.Draft => new[] { DetailAction.Edit, DetailAction.Post, DetailAction.Delete },
        JournalStatus.Reversed => new[] { DetailAction.OpenReversal },
        JournalStatus.Posted => j.ReversalOf is null
            ? new[] { DetailAction.Reverse, DetailAction.Copy }
            : new[] { DetailAction.Copy, DetailAction.OpenOriginal },
        _ => throw new ArgumentOutOfRangeException(nameof(j), j.Status, $"LedgerActions: {j.Number} has an unknown status"),
    };

    /// <summary>The action a menu item key names. Throws on a key that names none.</summary>
    public static DetailAction Named(string key)
    {
        foreach (KeyValuePair<DetailAction, string> pair in Keys)
        {
            if (pair.Value == key) return pair.Key;
        }
        throw new ArgumentException($"LedgerActions: unknown action \"{key}\"", nameof(key));
    }

    /// <summary>A row's menu: the journal's actions, Hapus marked as dangerous.</summary>
    public static IReadOnlyList<FdyMenuItem> MenuItems(Journal j) =>
        ActionsOf(j).Select(a => new FdyMenuItem(KeyOf(a), LabelOf(a)) { Danger = a == DetailAction.Delete }).ToList();
}
