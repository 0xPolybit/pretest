import { cloneElement, type ReactElement, useId } from "react";
import { FONT_SIZES, type Settings } from "@/lib/settings";
import { Dialog, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "@/ui/dialog";
import { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from "@/ui/number-field";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";

const THEMES = [
  { value: "dark", label: "Dark" },
  { value: "black", label: "Black" },
  { value: "light", label: "Light" },
];

type Props = { settings: Settings; onChange: (change: Partial<Settings>) => void };
type Key<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];

export function Preferences({ open, onOpenChange, settings, onChange }: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const number = (key: Key<number>, label: string, min: number, max: number, unit?: string) => (
    <Row label={label}>
      <NumberField
        className="w-32"
        format={unit ? { style: "unit", unit, unitDisplay: "short" } : undefined}
        max={max}
        min={min}
        onValueChange={(value) => value !== null && onChange({ [key]: value })}
        size="sm"
        value={settings[key]}
      >
        <NumberFieldGroup>
          <NumberFieldDecrement aria-label="Less" />
          <NumberFieldInput aria-label={label} />
          <NumberFieldIncrement aria-label="More" />
        </NumberFieldGroup>
      </NumberField>
    </Row>
  );
  const toggle = (key: Key<boolean>, label: string) => (
    <Row label={label}>
      <Switch checked={settings[key]} onCheckedChange={(checked) => onChange({ [key]: checked })} />
    </Row>
  );

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-semibold text-base">Preferences</DialogTitle>
        </DialogHeader>
        <DialogPanel className="space-y-5">
          <Group title="Appearance">
            <Row label="Theme">
              <Select
                items={THEMES}
                onValueChange={(theme) => onChange({ theme: theme as Settings["theme"] })}
                value={settings.theme}
              >
                <SelectTrigger className="w-32 min-w-0" size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectPopup>
                  {THEMES.map((theme) => (
                    <SelectItem key={theme.value} value={theme.value}>
                      {theme.label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </Row>
            {number("statementSize", "Statement text size", FONT_SIZES.min, FONT_SIZES.max)}
          </Group>
          <Group title="Editor">
            {number("editorSize", "Text size", FONT_SIZES.min, FONT_SIZES.max)}
            {number("tabSize", "Tab width", 2, 8)}
            {toggle("softTabs", "Indent with spaces")}
            {toggle("codeFolding", "Code folding")}
          </Group>
          <Group title="Running code">
            {number("minTimeLimit", "Shortest time limit", 1, 600, "second")}
            {number("outputLimitMb", "Output limit", 1, 64, "megabyte")}
          </Group>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-medium text-muted-foreground text-sm">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactElement<{ "aria-labelledby"?: string }> }) {
  const id = useId();
  return (
    <div className="flex h-10 items-center justify-between gap-4 text-sm">
      <span id={id}>{label}</span>
      {cloneElement(children, { "aria-labelledby": id })}
    </div>
  );
}
