'use client';

import { useState, type CSSProperties } from 'react';
import { colorHex, colorName, PRODUCT_COLOR_PALETTE } from '@/lib/colors';

function swatchStyle(value: string): CSSProperties {
  return { '--swatch-color': colorHex(value) } as CSSProperties;
}

export function ColorSwatches({ colors, selected, onSelect, compact = false }: {
  colors: string[];
  selected?: string;
  onSelect?: (color: string) => void;
  compact?: boolean;
}) {
  return <div className={`color-swatches${compact ? ' compact' : ''}`}>
    {colors.map(value => onSelect
      ? <button key={value} type="button" className={`color-swatch${selected === value ? ' selected' : ''}`} style={swatchStyle(value)} aria-label={`Choose ${colorName(value)}`} aria-pressed={selected === value} title={colorName(value)} onClick={() => onSelect(value)}><span className="color-swatch-dot"/><span className="color-swatch-name">{colorName(value)}</span></button>
      : <span key={value} className="color-swatch" style={swatchStyle(value)} title={colorName(value)}><span className="color-swatch-dot"/><span className="color-swatch-name">{colorName(value)}</span></span>)}
  </div>;
}

export function AdminColorPicker({ value, onChange, name = 'colors', label = 'Product colours' }: {
  value: string[];
  onChange: (colors: string[]) => void;
  name?: string;
  label?: string;
}) {
  const [customName, setCustomName] = useState('');
  const [customHex, setCustomHex] = useState('#bda783');
  function toggle(color: string) {
    const existingIndex = value.findIndex(item => item.toLowerCase() === color.toLowerCase() || colorName(item).toLowerCase() === colorName(color).toLowerCase());
    onChange(existingIndex >= 0 ? value.filter((_, index) => index !== existingIndex) : [...value, color]);
  }
  function addCustom() {
    const label = customName.trim().replaceAll(',', '').slice(0, 40);
    if (!label) return;
    const color = `${label}|${customHex}`;
    if (!value.some(item => item.toLowerCase() === color.toLowerCase() || colorName(item).toLowerCase() === label.toLowerCase())) onChange([...value, color]);
    setCustomName('');
  }

  return <fieldset className="admin-color-picker">
    <legend>{label}</legend>
    <input type="hidden" name={name} value={value.join(', ')}/>
    <p className="admin-color-help">Select one or more colours. The swatch and name appear on the storefront.</p>
    <div className="admin-color-palette">{PRODUCT_COLOR_PALETTE.map(color => <button key={color.name} type="button" className={`admin-color-choice${value.some(item => colorName(item).toLowerCase() === color.name.toLowerCase()) ? ' selected' : ''}`} aria-pressed={value.some(item => colorName(item).toLowerCase() === color.name.toLowerCase())} onClick={() => toggle(color.name)}><span className="admin-color-dot" style={{ '--swatch-color': color.hex } as CSSProperties}/><span>{color.name}</span></button>)}</div>
    {value.length > 0 && <div className="admin-color-selected"><span>Selected</span>{value.map(color => <button key={color} type="button" className="admin-color-tag" onClick={() => toggle(color)} title={`Remove ${colorName(color)}`}><i style={{ '--swatch-color': colorHex(color) } as CSSProperties}/>{colorName(color)} <b aria-hidden="true">×</b></button>)}</div>}
    <div className="admin-custom-color"><label className="field-label">Add a custom colour name<input maxLength={40} value={customName} placeholder="e.g. Dusty rose" onChange={event => setCustomName(event.target.value)}/></label><label className="admin-hex-label">Shade<input type="color" value={customHex} aria-label="Choose custom colour shade" onChange={event => setCustomHex(event.target.value)}/></label><button type="button" className="button outline" onClick={addCustom} disabled={!customName.trim()}>Add colour</button></div>
  </fieldset>;
}
