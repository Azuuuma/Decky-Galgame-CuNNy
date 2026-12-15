import { ButtonItem, PanelSection, PanelSectionRow } from "@decky/ui";
import { FaArrowLeft, FaCheck, FaSync } from "react-icons/fa";

export interface PickerViewItem {
  key: string;
  label: string;
  selected: boolean;
  onPick: () => void;
}

export interface PickerViewProps {
  title: string;
  backLabel: string;
  items: PickerViewItem[];
  onBack: () => void;
  showRefresh?: boolean;
  refreshing?: boolean;
  refreshLabel?: string;
  refreshingLabel?: string;
  onRefresh?: () => void;
}

export function PickerView({
  title,
  backLabel,
  items,
  onBack,
  showRefresh,
  refreshing,
  refreshLabel,
  refreshingLabel,
  onRefresh,
}: PickerViewProps) {
  return (
    <PanelSection title={title}>
      <PanelSectionRow>
        <ButtonItem layout="below" onClick={onBack}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
            <FaArrowLeft />
            <span>{backLabel}</span>
          </div>
        </ButtonItem>
      </PanelSectionRow>

      {showRefresh && onRefresh && (
        <PanelSectionRow>
          <ButtonItem layout="below" disabled={refreshing} onClick={onRefresh}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
              <FaSync />
              <span>{refreshing ? refreshingLabel : refreshLabel}</span>
            </div>
          </ButtonItem>
        </PanelSectionRow>
      )}

      {items.map((item) => (
        <PanelSectionRow key={item.key}>
          <ButtonItem layout="below" onClick={item.onPick}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
                fontWeight: item.selected ? 700 : 400,
              }}
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  textAlign: "left",
                }}
              >
                {item.label}
              </span>
              {item.selected && <FaCheck style={{ flexShrink: 0, marginLeft: "8px", color: "#1a9fff" }} />}
            </div>
          </ButtonItem>
        </PanelSectionRow>
      ))}
    </PanelSection>
  );
}
