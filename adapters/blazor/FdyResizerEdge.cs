namespace Freeday.Blazor;

/// <summary>The pane edge an <see cref="FdyResizer"/> sits on (#150). <c>Left</c> and <c>Right</c> split
/// vertically, <c>Top</c> and <c>Bottom</c> horizontally. It starts at 1, so an <c>Edge</c> left unset is
/// not a member and throws.</summary>
public enum FdyResizerEdge
{
    Left = 1,
    Right,
    Top,
    Bottom,
}
