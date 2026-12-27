import { useEffect, useRef } from "react";
import { ButtonItem, Focusable, PanelSection, PanelSectionRow } from "@decky/ui";
import { FaCheck, FaChevronRight, FaEyeSlash } from "react-icons/fa";

export interface PickerViewItem {
  key: string;
  label: string;
  selected: boolean;
  onPick: () => void;
  onSecondaryAction?: () => void;
  secondaryActionDescription?: string;
}

export interface PickerViewFooterLink {
  key: string;
  label: string;
  count?: number;
  hasSelected?: boolean;
  onOpen: () => void;
}

export interface PickerViewProps {
  title: string;
  items: PickerViewItem[];
  emptyText?: string;
  footerLink?: PickerViewFooterLink;
  footerNotes?: readonly string[];
  centerLabels?: boolean;
  initialFocusKey?: string | null;
  onInitialFocusConsumed?: () => void;
}

function focusElementInBox(box: HTMLDivElement | null | undefined) {
  if (!box) return;
  const btn = box.querySelector(
    'button, [tabindex]:not([tabindex="-1"])'
  ) as HTMLElement | null;
  if (btn) {
    btn.focus();
    btn.scrollIntoView({ block: "nearest" });
  }
}

export function PickerView({
  title,
  items,
  emptyText,
  footerLink,
  footerNotes,
  centerLabels,
  initialFocusKey,
  onInitialFocusConsumed,
}: PickerViewProps) {
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const footerRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusKeyRef = useRef<string | null>(null);
  const didInitialFocusRef = useRef<boolean>(false);

  useEffect(() => {
    let key = initialFocusKey ?? pendingFocusKeyRef.current;
    if (!key && !didInitialFocusRef.current) {
      didInitialFocusRef.current = true;
      key =
        items.find((i) => i.selected)?.key ??
        items[0]?.key ??
        footerLink?.key ??
        null;
    }
    if (!key) return;
    pendingFocusKeyRef.current = null;
    const timer = setTimeout(() => {
      if (footerLink && key === footerLink.key) {
        focusElementInBox(footerRef.current);
      } else if (itemRefs.current[key]) {
        focusElementInBox(itemRefs.current[key]);
      } else if (footerRef.current) {
        focusElementInBox(footerRef.current);
      }
      if (initialFocusKey) {
        onInitialFocusConsumed?.();
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [items, footerLink, initialFocusKey, onInitialFocusConsumed]);

  const handleSecondaryAction = (idx: number, item: PickerViewItem) => {
    if (!item.onSecondaryAction) return;
    if (idx + 1 < items.length) {
      pendingFocusKeyRef.current = items[idx + 1].key;
    } else if (idx > 0) {
      pendingFocusKeyRef.current = items[idx - 1].key;
    } else if (footerLink) {
      pendingFocusKeyRef.current = footerLink.key;
    }
    item.onSecondaryAction();
  };

  return (
    <PanelSection title={title}>
      {items.length === 0 && emptyText && (
        <PanelSectionRow>
          <div style={{ fontSize: "12px", opacity: 0.85, lineHeight: 1.35, padding: "10px 0" }}>
            {emptyText}
          </div>
        </PanelSectionRow>
      )}

      {items.map((item, idx) => {
        const button = (
          <ButtonItem layout="below" onClick={item.onPick}>
            <div
              style={{
                display: "flex",
                justifyContent: centerLabels ? "center" : "space-between",
                alignItems: "center",
                position: centerLabels ? "relative" : undefined,
                width: "100%",
                fontWeight: item.selected ? 700 : 400,
              }}
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  textAlign: centerLabels ? "center" : "left",
                  padding: centerLabels ? "0 22px" : undefined,
                }}
              >
                {item.label}
              </span>
              {item.selected && (
                <FaCheck
                  style={
                    centerLabels
                      ? { position: "absolute", right: 0, flexShrink: 0, color: "#1a9fff" }
                      : { flexShrink: 0, marginLeft: "8px", color: "#1a9fff" }
                  }
                />
              )}
            </div>
          </ButtonItem>
        );

        return (
          <PanelSectionRow key={item.key}>
            <div
              ref={(el) => {
                itemRefs.current[item.key] = el;
              }}
              style={{ width: "100%" }}
            >
              {item.onSecondaryAction ? (
                <Focusable
                  onSecondaryButton={(e: any) => {
                    e?.preventDefault?.();
                    e?.stopPropagation?.();
                    handleSecondaryAction(idx, item);
                  }}
                  onSecondaryActionDescription={item.secondaryActionDescription}
                >
                  {button}
                </Focusable>
              ) : (
                button
              )}
            </div>
          </PanelSectionRow>
        );
      })}

      {footerLink && (
        <PanelSectionRow key={footerLink.key}>
          <div ref={footerRef} style={{ width: "100%" }}>
            <ButtonItem layout="below" onClick={footerLink.onOpen}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  width: "100%",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    minWidth: 0,
                  }}
                >
                  <FaEyeSlash style={{ flexShrink: 0, opacity: 0.85 }} />
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      textAlign: "left",
                    }}
                  >
                    {typeof footerLink.count === "number"
                      ? `${footerLink.label} (${footerLink.count})`
                      : footerLink.label}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                  {footerLink.hasSelected && <FaCheck style={{ color: "#1a9fff" }} />}
                  <FaChevronRight style={{ opacity: 0.8 }} />
                </div>
              </div>
            </ButtonItem>
          </div>
        </PanelSectionRow>
      )}

      {footerNotes && footerNotes.length > 0 && (
        <PanelSectionRow>
          <div className="cunny-note-box">
            <div style={{ fontSize: "12px", opacity: 0.85, lineHeight: 1.35, wordBreak: "break-word" }}>
              {footerNotes.map((line, i) => (
                <div key={i} style={i > 0 ? { marginTop: "6px" } : undefined}>
                  {line}
                </div>
              ))}
            </div>
          </div>
        </PanelSectionRow>
      )}
    </PanelSection>
  );
}
