import { useEffect, useRef } from "react";
import { ButtonItem, Focusable, PanelSection, PanelSectionRow } from "@decky/ui";
import { FaCheck, FaChevronRight, FaEyeSlash, FaSync } from "react-icons/fa";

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
  showRefresh?: boolean;
  refreshing?: boolean;
  refreshLabel?: string;
  refreshingLabel?: string;
  onRefresh?: () => void;
  emptyText?: string;
  footerLink?: PickerViewFooterLink;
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
  showRefresh,
  refreshing,
  refreshLabel,
  refreshingLabel,
  onRefresh,
  emptyText,
  footerLink,
  centerLabels,
  initialFocusKey,
  onInitialFocusConsumed,
}: PickerViewProps) {
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const refreshRef = useRef<HTMLDivElement | null>(null);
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
        (showRefresh && onRefresh ? "__refresh__" : null);
    }
    if (!key) return;
    pendingFocusKeyRef.current = null;
    const timer = setTimeout(() => {
      if (key === "__refresh__") {
        focusElementInBox(refreshRef.current);
      } else if (footerLink && key === footerLink.key) {
        focusElementInBox(footerRef.current);
      } else if (itemRefs.current[key]) {
        focusElementInBox(itemRefs.current[key]);
      } else if (footerRef.current) {
        focusElementInBox(footerRef.current);
      } else {
        focusElementInBox(refreshRef.current);
      }
      if (initialFocusKey) {
        onInitialFocusConsumed?.();
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [items, footerLink, showRefresh, onRefresh, initialFocusKey, onInitialFocusConsumed]);

  const handleSecondaryAction = (idx: number, item: PickerViewItem) => {
    if (!item.onSecondaryAction) return;
    if (idx + 1 < items.length) {
      pendingFocusKeyRef.current = items[idx + 1].key;
    } else if (idx > 0) {
      pendingFocusKeyRef.current = items[idx - 1].key;
    } else if (footerLink) {
      pendingFocusKeyRef.current = footerLink.key;
    } else {
      pendingFocusKeyRef.current = "__refresh__";
    }
    item.onSecondaryAction();
  };

  return (
    <PanelSection title={title}>
      {showRefresh && onRefresh && (
        <PanelSectionRow>
          <div ref={refreshRef} style={{ width: "100%" }}>
            <ButtonItem layout="below" disabled={refreshing} onClick={onRefresh}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                <FaSync />
                <span>{refreshing ? refreshingLabel : refreshLabel}</span>
              </div>
            </ButtonItem>
          </div>
        </PanelSectionRow>
      )}

      {items.length === 0 && emptyText && (
        <PanelSectionRow>
          <div style={{ fontSize: "12px", opacity: 0.75, padding: "8px 2px" }}>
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
    </PanelSection>
  );
}
