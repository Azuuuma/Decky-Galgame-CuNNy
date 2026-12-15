import type { ReactNode } from "react";
import { ButtonItem } from "@decky/ui";
import { FaChevronDown } from "react-icons/fa";
import type { PickerOption } from "../types";

export interface PickerFieldProps<T> {
  label?: ReactNode;
  options: readonly PickerOption<T>[];
  selectedValue: T;
  displayOverride?: string;
  fallbackLabel?: string;
  onOpen: () => void;
  disabled?: boolean;
  containerRef?: (el: HTMLDivElement | null) => void;
}

export function PickerField<T>({
  label,
  options,
  selectedValue,
  displayOverride,
  fallbackLabel,
  onOpen,
  disabled,
  containerRef,
}: PickerFieldProps<T>) {
  const current = options.find((o) => o.data === selectedValue);
  const displayLabel = displayOverride ?? (current ? current.label : fallbackLabel ?? "(none)");

  return (
    <div ref={containerRef} style={{ width: "100%" }}>
      <ButtonItem label={label} layout="below" disabled={disabled} onClick={onOpen}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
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
            {displayLabel}
          </span>
          <FaChevronDown style={{ flexShrink: 0, marginLeft: "8px", opacity: 0.8 }} />
        </div>
      </ButtonItem>
    </div>
  );
}
