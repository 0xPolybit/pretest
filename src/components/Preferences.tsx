import { CaretRightIcon } from "@phosphor-icons/react";
import { Button } from "@/ui/button";
import { cloneElement, type ReactElement, useId } from "react";
import { FONT_SIZES, type Settings } from "@/lib/settings";
import { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from "@/ui/number-field";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";

const THEMES = [
  { value: "dark", label: "Dark" },
  { value: "black", label: "Black" },
  { value: "light", label: "Light" },
];

type Props = { onPaths: () => void; settings: Settings; onChange: (change: Partial<Settings>) => void };
type Key<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];

export function Preferences({ settings, onChange, onPaths }: Props) {
  const number = (key: Key<number>, label: string, min: number, max: number, unit?: string) => (
    <Row label={label}>
      <NumberField
        className="w-32 shrink-0"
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
    <div className="space-y-4">
      <Group title="Appearance">
        <Row label="Theme">
          <Select
            items={THEMES}
            onValueChange={(theme) => onChange({ theme: theme as Settings["theme"] })}
            value={settings.theme}
          >
            <SelectTrigger aria-label="Theme" className="w-32 min-w-0" size="sm">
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
        <Button className="-mx-2 h-9 w-[calc(100%+1rem)] justify-between px-2 font-normal" onClick={onPaths} variant="ghost">
          Compiler paths
          <CaretRightIcon />
        </Button>
        {number("minTimeLimit", "Shortest time limit", 1, 600, "second")}
        {number("outputLimitMb", "Output limit", 1, 64, "megabyte")}
      </Group>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-1 font-medium text-muted-foreground text-sm">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactElement<{ "aria-labelledby"?: string }> }) {
  const id = useId();
  return (
    <div className="flex min-h-9 items-center justify-between gap-2 text-sm">
      <span id={id}>{label}</span>
      {cloneElement(children, { "aria-labelledby": id })}
    </div>
  );
}
