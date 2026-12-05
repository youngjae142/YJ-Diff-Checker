# YJ Diff Checker

Compare two versions of a document side by side in your browser. As you edit, YJ Diff Checker highlights the words and lines that changed. For LaTeX manuscripts, you can also export a single `.tex` file that shows deletions with strikethrough and additions with a highlight when you compile it.

[Download the app (ZIP)](https://github.com/youngjae142/YJ-Diff-Checker/archive/refs/heads/main.zip)

## Compare two versions

1. Unzip the download and open `diffchecker.html` in your browser. The comparison runs in your browser. You’ll need an internet connection to load the editor.
2. Paste the original text into **Before (Original)** on the left and the revised text into **After (Modified)** on the right. Edit either side to see the comparison update.
3. Red marks deletions on the left, and mint green marks additions on the right. Use the **⬆️** and **⬇️** buttons in the toolbar to jump to the previous or next change.

![Side-by-side comparison showing five readings changed to ten and the sampling interval reduced from 10 seconds to 5.](docs/images/comparison.png)

To restore the original wording for one change, click the **▶** arrow in the right editor’s margin. It copies that block from the left into the right.

## Mark up a LaTeX manuscript

1. Click the folder button (**📂 Load File**) and find **Compare LaTeX files**. Choose your original `.tex` file under **Left (original)** and your revision under **Right (modified)**. Close the dialog with **✖**. If you’ve already pasted both versions into the editor, start with step 2.
2. Click **LaTeX Diff**. A new tab opens with the combined LaTeX source in a text box.
3. Choose **Deletion color (left)** and **Addition color (right)**. The app remembers both colors for other files and new result tabs in the same browser.
4. Click **Copy source** to copy the LaTeX or **Download .tex** to save it as `diff.tex`. If your manuscript uses figures or bibliography files, compile `diff.tex` in the same project so LaTeX can find them.

![LaTeX result tab showing the deletion and addition color menus, the Download .tex and Copy source buttons, and the marked-up source.](docs/images/latex-diff.png)

In the compiled example below, the sampling interval changes from 10 seconds to 5. The old value **10** has a red background and a strikethrough. The new value **5** has a blue background. Shared text and math symbols keep their original formatting.

![Compiled report with strikethrough on red backgrounds for “10” and “mean” and blue highlights for “5” and “median”.](docs/images/latex-pdf.png)

The exported source preserves the revision’s line numbers. For example, the sampling interval appears on line 10 of both the right-hand source and `diff.tex`.

## Save and reopen your work

| To | How |
| --- | --- |
| Save both versions together | Click **💾 Save** in the main editor or press **Ctrl+S** (**⌘S** on Mac). Both panes are saved in one `.txt` file. Use **💾 As** to choose a new filename. |
| Resume a comparison | Open **📂 Load File → Browse Device** and choose the saved `.txt` file to restore both panes. Opening an ordinary `.txt` file puts the same text in both panes so you can start editing. |
| Find earlier work | Open **📂 Load File**. **Recent History** lists recent files, and **Recovery Caches** lists work temporarily stored in your browser. |
| Adjust the view | Choose a font and text size in the toolbar, or click **🌙** for dark mode. Drag the divider between the editors to adjust their widths. |

If the LaTeX result tab doesn’t open, allow pop-ups for the page and click **LaTeX Diff** again.

## License

[GNU General Public License v3.0](LICENSE)
