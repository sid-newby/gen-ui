"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import type { ToolComponentProps } from "../tool-registry";

// =============================================================================
// Types
// =============================================================================

type ViewMode = "split" | "editor" | "preview";

interface ToolbarAction {
  label: string;
  icon: string;
  prefix: string;
  suffix: string;
  block?: boolean;
}

// =============================================================================
// Constants
// =============================================================================

const TOOLBAR_ACTIONS: ToolbarAction[] = [
  { label: "Bold", icon: "B", prefix: "**", suffix: "**" },
  { label: "Italic", icon: "I", prefix: "*", suffix: "*" },
  { label: "Heading", icon: "H", prefix: "# ", suffix: "", block: true },
  { label: "Link", icon: "\u{1F517}", prefix: "[", suffix: "](url)" },
  { label: "Code", icon: "`", prefix: "`", suffix: "`" },
  { label: "List", icon: "\u2022", prefix: "- ", suffix: "", block: true },
];

const DEFAULT_CONTENT = `# Welcome to the Notepad

Write some **markdown** here and see it rendered in real time.

## Features

- **Bold** and *italic* text
- \`inline code\` and code blocks
- [Links](https://example.com)
- Headings and lists

\`\`\`
const greeting = "Hello, world!";
console.log(greeting);
\`\`\`

Start editing to try it out!
`;

// =============================================================================
// Markdown Parser
// =============================================================================

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function parseMarkdown(raw: string): string {
  // Escape HTML entities first for safety
  let html = escapeHtml(raw);

  // Code blocks (triple backtick) — must be processed before inline transforms
  html = html.replace(
    /```(?:\w*)\n([\s\S]*?)```/g,
    '<pre class="md-code-block"><code>$1</code></pre>'
  );

  // Split into lines for block-level processing, but preserve code blocks
  const codeBlockPlaceholders: string[] = [];
  html = html.replace(
    /<pre class="md-code-block"><code>[\s\S]*?<\/code><\/pre>/g,
    (match) => {
      codeBlockPlaceholders.push(match);
      return `__CODE_BLOCK_${codeBlockPlaceholders.length - 1}__`;
    }
  );

  // Process line by line
  const lines = html.split("\n");
  const processed: string[] = [];
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Check for code block placeholder — pass through as-is
    if (line.match(/__CODE_BLOCK_\d+__/)) {
      if (inList) {
        processed.push("</ul>");
        inList = false;
      }
      processed.push(line);
      continue;
    }

    // Headings
    if (line.match(/^### /)) {
      if (inList) { processed.push("</ul>"); inList = false; }
      line = `<h3 class="md-h3">${line.slice(4)}</h3>`;
      processed.push(line);
      continue;
    }
    if (line.match(/^## /)) {
      if (inList) { processed.push("</ul>"); inList = false; }
      line = `<h2 class="md-h2">${line.slice(3)}</h2>`;
      processed.push(line);
      continue;
    }
    if (line.match(/^# /)) {
      if (inList) { processed.push("</ul>"); inList = false; }
      line = `<h1 class="md-h1">${line.slice(2)}</h1>`;
      processed.push(line);
      continue;
    }

    // List items
    if (line.match(/^- /)) {
      if (!inList) {
        processed.push('<ul class="md-list">');
        inList = true;
      }
      processed.push(`<li>${line.slice(2)}</li>`);
      continue;
    }

    // Close list if we hit a non-list line
    if (inList) {
      processed.push("</ul>");
      inList = false;
    }

    // Blank lines become paragraph breaks
    if (line.trim() === "") {
      processed.push('<div class="md-break"></div>');
      continue;
    }

    // Wrap in paragraph
    processed.push(`<p class="md-p">${line}</p>`);
  }

  if (inList) {
    processed.push("</ul>");
  }

  html = processed.join("\n");

  // Inline transforms (applied after block-level)
  // Bold
  html = html.replace(
    /\*\*(.+?)\*\*/g,
    '<strong class="md-bold">$1</strong>'
  );
  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em class="md-italic">$1</em>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
  // Links
  html = html.replace(
    /\[(.+?)\]\((.+?)\)/g,
    '<a class="md-link" href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  // Restore code blocks
  codeBlockPlaceholders.forEach((block, idx) => {
    html = html.replace(`__CODE_BLOCK_${idx}__`, block);
  });

  return html;
}

// =============================================================================
// Hooks
// =============================================================================

function useDebouncedEffect(
  callback: () => void,
  deps: unknown[],
  delay: number
) {
  useEffect(() => {
    const timer = setTimeout(callback, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// =============================================================================
// Sub-components
// =============================================================================

function ToolbarButton({
  action,
  textareaRef,
  content,
  onContentChange,
}: {
  action: ToolbarAction;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  content: string;
  onContentChange: (value: string) => void;
}) {
  const handleClick = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end);

    let insertion: string;
    let cursorOffset: number;

    if (action.block) {
      // Block-level: insert prefix at start of line (or at cursor if no selection)
      const placeholder = selected || "text";
      insertion = `${action.prefix}${placeholder}${action.suffix}`;
      cursorOffset = action.prefix.length;
    } else {
      const placeholder = selected || "text";
      insertion = `${action.prefix}${placeholder}${action.suffix}`;
      cursorOffset = action.prefix.length;
    }

    const newContent =
      content.slice(0, start) + insertion + content.slice(end);
    onContentChange(newContent);

    // Restore focus and selection after React re-render
    requestAnimationFrame(() => {
      textarea.focus();
      if (selected) {
        textarea.selectionStart = start + action.prefix.length;
        textarea.selectionEnd = start + action.prefix.length + selected.length;
      } else {
        textarea.selectionStart = start + cursorOffset;
        textarea.selectionEnd = start + cursorOffset + "text".length;
      }
    });
  }, [action, content, onContentChange, textareaRef]);

  return (
    <button
      type="button"
      onClick={handleClick}
      title={action.label}
      className={cn(
        "px-2 py-1 text-xs rounded transition-colors",
        "bg-white/5 hover:bg-white/10 text-muted hover:text-foreground",
        "border border-border/50 hover:border-border",
        action.icon === "I" && "italic",
        action.icon === "B" && "font-bold"
      )}
    >
      {action.icon}
    </button>
  );
}

function ViewToggle({
  mode,
  onModeChange,
}: {
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
}) {
  const modes: { value: ViewMode; label: string }[] = [
    { value: "editor", label: "Edit" },
    { value: "split", label: "Split" },
    { value: "preview", label: "View" },
  ];

  return (
    <div className="flex items-center gap-0.5 rounded-md border border-border/50 overflow-hidden">
      {modes.map((m) => (
        <button
          key={m.value}
          type="button"
          onClick={() => onModeChange(m.value)}
          className={cn(
            "px-2 py-1 text-xs transition-colors",
            mode === m.value
              ? "bg-accent-teal/20 text-accent-teal"
              : "text-muted hover:text-foreground hover:bg-white/5"
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

function Footer({ content }: { content: string }) {
  const stats = useMemo(() => {
    const chars = content.length;
    const words = content.trim() === "" ? 0 : content.trim().split(/\s+/).length;
    return { chars, words };
  }, [content]);

  return (
    <div className="flex items-center justify-end px-3 py-1.5 border-t border-border/30 text-[10px] text-muted tabular-nums">
      {stats.chars} chars &middot; {stats.words} words
    </div>
  );
}

// =============================================================================
// Main Component
// =============================================================================

export default function MarkdownNotepad({ instanceId }: ToolComponentProps) {
  const storageKey = `genui-notepad-${instanceId}`;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [content, setContent] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [mounted, setMounted] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setContent(saved !== null ? saved : DEFAULT_CONTENT);
    } catch {
      setContent(DEFAULT_CONTENT);
    }
    setMounted(true);
  }, [storageKey]);

  // Debounced save to localStorage
  useDebouncedEffect(
    () => {
      if (!mounted) return;
      try {
        localStorage.setItem(storageKey, content);
      } catch {
        // localStorage may be full or unavailable
      }
    },
    [content, mounted, storageKey],
    500
  );

  const renderedHtml = useMemo(() => parseMarkdown(content), [content]);

  const handleContentChange = useCallback((value: string) => {
    setContent(value);
  }, []);

  // Don't render until mounted to avoid hydration mismatch with localStorage
  if (!mounted) {
    return (
      <div className="flex items-center justify-center h-48 text-muted text-sm">
        Loading...
      </div>
    );
  }

  const showEditor = viewMode === "split" || viewMode === "editor";
  const showPreview = viewMode === "split" || viewMode === "preview";

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/30 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          {TOOLBAR_ACTIONS.map((action) => (
            <ToolbarButton
              key={action.label}
              action={action}
              textareaRef={textareaRef}
              content={content}
              onContentChange={handleContentChange}
            />
          ))}
        </div>
        <ViewToggle mode={viewMode} onModeChange={setViewMode} />
      </div>

      {/* Editor + Preview */}
      <div
        className={cn(
          "flex-1 min-h-0 overflow-hidden",
          viewMode === "split"
            ? "flex flex-col sm:flex-row"
            : "flex"
        )}
      >
        {/* Editor pane */}
        {showEditor && (
          <div
            className={cn(
              "flex flex-col min-h-0",
              viewMode === "split"
                ? "flex-1 sm:border-r border-b sm:border-b-0 border-border/30"
                : "flex-1"
            )}
          >
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => handleContentChange(e.target.value)}
              spellCheck={false}
              className={cn(
                "flex-1 w-full resize-none p-3 font-mono text-sm",
                "bg-black/30 text-foreground placeholder:text-muted",
                "outline-none border-none",
                "min-h-[120px]"
              )}
              placeholder="Write some markdown..."
            />
          </div>
        )}

        {/* Preview pane */}
        {showPreview && (
          <div
            className={cn(
              "flex-1 min-h-0 overflow-auto p-3",
              viewMode === "split" ? "" : ""
            )}
          >
            <div
              className="md-preview text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <Footer content={content} />

      {/* Scoped styles for rendered markdown */}
      <style>{`
        .md-preview .md-h1 {
          font-size: 1.375rem;
          font-weight: 700;
          margin-bottom: 0.5rem;
          color: var(--color-foreground, #fff);
        }
        .md-preview .md-h2 {
          font-size: 1.125rem;
          font-weight: 600;
          margin-bottom: 0.375rem;
          color: var(--color-foreground, #fff);
        }
        .md-preview .md-h3 {
          font-size: 0.975rem;
          font-weight: 600;
          margin-bottom: 0.25rem;
          color: var(--color-foreground, #fff);
        }
        .md-preview .md-p {
          margin-bottom: 0.25rem;
        }
        .md-preview .md-break {
          height: 0.5rem;
        }
        .md-preview .md-bold {
          font-weight: 700;
        }
        .md-preview .md-italic {
          font-style: italic;
        }
        .md-preview .md-inline-code {
          font-family: var(--font-geist-mono, ui-monospace, monospace);
          font-size: 0.8em;
          padding: 0.125rem 0.375rem;
          border-radius: 0.25rem;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .md-preview .md-code-block {
          font-family: var(--font-geist-mono, ui-monospace, monospace);
          font-size: 0.8em;
          padding: 0.75rem 1rem;
          border-radius: 0.375rem;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.06);
          overflow-x: auto;
          margin: 0.5rem 0;
          white-space: pre;
        }
        .md-preview .md-link {
          color: var(--color-accent-teal, #2dd4bf);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .md-preview .md-link:hover {
          opacity: 0.8;
        }
        .md-preview .md-list {
          list-style-type: disc;
          padding-left: 1.25rem;
          margin: 0.25rem 0;
        }
        .md-preview .md-list li {
          margin-bottom: 0.125rem;
        }
      `}</style>
    </div>
  );
}
