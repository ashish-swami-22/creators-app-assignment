import { CreditCard, Image, Link } from 'lucide-react';

export interface CustomizationPanelProps {
  color: 'purple' | 'charcoal' | 'orange' | 'red';
  font: 'geist' | 'figtree' | 'dm-sans' | 'urbanist';
  onColorChange: (color: CustomizationPanelProps['color']) => void;
  onFontChange: (font: CustomizationPanelProps['font']) => void;
}

const colors = [
  {
    value: 'purple',
    label: 'Purple',
    background: 'var(--creator-theme-purple)',
  },
  {
    value: 'charcoal',
    label: 'Charcoal',
    background: 'var(--creator-theme-charcoal)',
  },
  {
    value: 'orange',
    label: 'Orange',
    background: 'var(--creator-theme-orange)',
  },
  { value: 'red', label: 'Red', background: 'var(--creator-theme-red)' },
] as const;

const fonts = [
  { value: 'geist', label: 'Geist', family: 'var(--font-geist)' },
  { value: 'figtree', label: 'Figtree', family: 'var(--font-figtree)' },
  { value: 'dm-sans', label: 'DM Sans', family: 'var(--font-dm-sans)' },
  { value: 'urbanist', label: 'Urbanist', family: 'var(--font-urbanist)' },
] as const;

const benefits = [
  { icon: Image, text: 'Post exclusive content for your subscribers' },
  { icon: CreditCard, text: 'Sell memberships & one-off unlocks' },
  { icon: Link, text: 'Replace every other bio link with this one' },
] as const;

export function CustomizationPanel({
  color,
  font,
  onColorChange,
  onFontChange,
}: CustomizationPanelProps) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold text-foreground">Make it yours</h2>
        <p className="mt-2 text-sm text-text-secondary">
          Pick a look for your site. You can change this anytime.
        </p>

        <fieldset className="mt-6 min-w-0">
          <legend className="text-sm font-medium text-text-secondary">
            Color
          </legend>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {colors.map((option) => (
              <label
                key={option.value}
                className="flex min-w-0 cursor-pointer flex-col items-center gap-2"
              >
                <input
                  type="radio"
                  name="creator-color"
                  value={option.value}
                  checked={color === option.value}
                  onChange={() => onColorChange(option.value)}
                  className="peer sr-only"
                />
                <span className="flex h-11 w-11 max-w-full items-center justify-center rounded-full border-2 border-transparent p-1 peer-checked:border-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                  <span
                    className="h-full w-full rounded-full"
                    style={{ backgroundColor: option.background }}
                  />
                </span>
                <span className="text-center text-xs text-text-secondary">
                  {option.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-6 min-w-0">
          <legend className="text-sm font-medium text-text-secondary">
            Font
          </legend>
          <div className="mt-4 flex flex-col gap-2">
            {fonts.map((option) => (
              <label key={option.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="creator-font"
                  value={option.value}
                  checked={font === option.value}
                  onChange={() => onFontChange(option.value)}
                  className="peer sr-only"
                />
                <span className="flex min-h-12 items-center gap-4 rounded-xl border border-border bg-surface-secondary px-4 text-foreground peer-checked:border-2 peer-checked:border-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                  <span
                    className="text-2xl"
                    style={{ fontFamily: option.family }}
                    aria-hidden="true"
                  >
                    Aa
                  </span>
                  <span className="text-base">{option.label}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <ul className="flex flex-col gap-4">
          {benefits.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-start gap-3 text-sm text-foreground"
            >
              <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
