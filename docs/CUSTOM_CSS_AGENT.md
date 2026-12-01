# Agy Powertools Custom CSS Guide (for AI Agents & Users)

Agy Powertools supports persistent, hot-reloaded user CSS stored outside the plugin installation folder so plugin updates never overwrite your UI customizations.

## File Location & Lifecycle

- **Default theme (`default`)**:
  - **Windows**: `%USERPROFILE%\.gemini\antigravity\plugin_data\agy-powertools\custom.css`
  - **macOS / Linux**: `~/.gemini/antigravity/plugin_data/agy-powertools/custom.css`
- **Built-in presets & user custom themes**:
  - Stored in `<dataDir>/themes/<id>.css` (for example `themes/warm-paper.css`, `themes/morandi.css`, or custom theme files listed in `themes/index.json`).
  - Only the currently selected theme's `.css` file is injected live (single-layer WYSIWYG model).
- **Limit**: 256 KB UTF-8 text per theme file.
- **Hot-reload**: Saving the active theme's `.css` file on disk (or saving in **Powertools -> Settings -> General -> Custom CSS**) automatically injects `<style id="agy-powertools-custom-css">` into all open Antigravity Hub and Swarm windows within ~4 seconds, with no app restart required.
- **Safety Kill-Switch**: Toggling **Custom CSS** off (or disabling Powertools) immediately removes the injected `<style>` tag without deleting your `.css` files.
- **Recovery**: If a rule accidentally hides Powertools Settings (`[data-agy-management-page]`), clear or delete the active theme `.css` file (`custom.css` or `themes/<id>.css`) in the Powertools data folder, reset a modified built-in preset, or disable Powertools via the Sidecar to recover immediately.

## Guidelines for AI Agents Editing `custom.css`

1. Always read the existing `custom.css` first and preserve existing user rules unless asked to remove or replace them.
2. Prefer stable `data-testid`, `aria-label`, or semantic `.agy-*` / `.pt-*` selectors over fragile hashed utility classes.
3. Add a short comment above each rule block explaining what it customizes so the user can edit or remove rules later.
4. Use `!important` sparingly and only when overriding inline styles, theme variables on `body[data-agy-theme]`, or high-specificity utility classes.
5. Never hide `[data-agy-management-page]` or Settings controls globally so the user can always toggle or reset Custom CSS.
6. **Theme Variable Scope**: Antigravity defines its live theme variables (`--background`, `--sidebar`, `--card`, `--card-border`, `--card-edge`, `--sidebar-secondary`, `--onyx-frame`, `--onyx-well`, `--onyx-raised`, `--onyx-selected`, `--onyx-key`, etc.) on `body[data-agy-theme]` and `body[data-agy-theme].dark` — NOT just `:root`. Rules targeting only `:root` or `.dark` will be shadowed. Always target `:root, body, body[data-agy-theme]` (light) and `:root.dark, body.dark, body[data-agy-theme].dark` (dark) with `!important` on custom-property declarations.

## Verified Stable Selectors

| UI Area | Selector | Notes |
| --- | --- | --- |
| Sidebar row hover archive button | `.agy-row-actions [data-testid="conversation-archive-button"]` | Hides only the quick hover button; keeps Archive in the `...` more menu (Issue #184). |
| Sidebar row action bar | `.agy-row-actions` | Container for hover actions on conversation rows. |
| Model selector dropdown menu | `[data-testid="model-selector-panel"]` | Model picker popover container. |
| Model selector trigger button | `[data-testid="model-selector-trigger"]` | Model switcher button in the composer bar. |
| Composer card container | `.surface-composer-card` | Chat input box card. |
| User message bubble | `[data-testid="user-input-step"]` | User prompt message blocks in conversation view. |
| Assistant response block | `[data-testid="agent-response"]` | Assistant reply container. |
| Powertools management page | `[data-agy-management-page]` | Full Powertools dashboard & settings page. |

## Common Recipes

### 1. Hide sidebar hover Archive button (keep it in the `...` menu)

```css
/* 隐藏侧栏会话行悬停时的快捷归档按钮（Issue #184） */
.agy-row-actions [data-testid="conversation-archive-button"] {
  display: none !important;
}
```

### 2. Softer composer card border and radius

```css
/* Slightly rounder composer input card */
.surface-composer-card {
  border-radius: 16px !important;
}
```
