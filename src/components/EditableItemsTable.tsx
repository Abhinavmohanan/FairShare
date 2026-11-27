'use client';

import { useState } from 'react';
import { ExtractedItem } from '@/types';
import { formatCurrency } from '@/utils';

interface EditableItemsTableProps {
  items: ExtractedItem[];
  onChange: (items: ExtractedItem[]) => void;
  className?: string;
}

export default function EditableItemsTable({
  items,
  onChange,
  className = '',
}: EditableItemsTableProps) {
  const [editingCell, setEditingCell] = useState<{
    row: number;
    field: keyof ExtractedItem;
  } | null>(null);

  const handleCellChange = (
    rowIndex: number,
    field: keyof ExtractedItem,
    value: string
  ) => {
    const newItems = items.map((item, i) => {
      if (i !== rowIndex) return item;
      if (field === 'item_name') {
        return { ...item, item_name: value };
      }
      const numValue = Math.max(0, parseFloat(value) || 0);
      return { ...item, [field]: numValue };
    });
    onChange(newItems);
  };

  const addNewItem = () => {
    const newItem: ExtractedItem = {
      item_name: `Item ${items.length + 1}`,
      quantity: 1,
      unit_price: 0,
    };
    onChange([...items, newItem]);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const calculateTotal = () =>
    items.reduce((total, item) => total + item.quantity * item.unit_price, 0);

  return (
    <div className={`surface-card overflow-hidden ${className}`}>
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse">
          <thead
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <tr>
              <th
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                #
              </th>
              <th
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Item Name
              </th>
              <th
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Qty
              </th>
              <th
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Unit Price
              </th>
              <th
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Line Total
              </th>
              <th
                className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Remove
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr
                key={index}
                className="border-b transition-colors"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <td
                  className="font-mono-num px-4 py-3 text-xs"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {index + 1}
                </td>

                <td className="px-4 py-2.5">
                  {editingCell?.row === index && editingCell.field === 'item_name' ? (
                    <input
                      type="text"
                      value={item.item_name}
                      onChange={(e) => handleCellChange(index, 'item_name', e.target.value)}
                      onBlur={() => setEditingCell(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingCell(null);
                      }}
                      className="input-token w-full px-2.5 py-1.5 text-sm"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingCell({ row: index, field: 'item_name' })}
                      className="w-full rounded-lg px-2 py-1 text-left text-sm font-medium transition-colors hover:opacity-80"
                      style={{ color: 'var(--color-text)' }}
                    >
                      {item.item_name || 'Untitled item'}
                    </button>
                  )}
                </td>

                <td className="px-4 py-2.5 text-right">
                  {editingCell?.row === index && editingCell.field === 'quantity' ? (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.quantity}
                      onChange={(e) => handleCellChange(index, 'quantity', e.target.value)}
                      onBlur={() => setEditingCell(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingCell(null);
                      }}
                      className="input-token font-mono-num ml-auto w-24 px-2.5 py-1.5 text-right text-sm"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingCell({ row: index, field: 'quantity' })}
                      className="font-mono-num rounded-lg px-2 py-1 text-sm"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {item.quantity}
                    </button>
                  )}
                </td>

                <td className="px-4 py-2.5 text-right">
                  {editingCell?.row === index && editingCell.field === 'unit_price' ? (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.unit_price}
                      onChange={(e) => handleCellChange(index, 'unit_price', e.target.value)}
                      onBlur={() => setEditingCell(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingCell(null);
                      }}
                      className="input-token font-mono-num ml-auto w-28 px-2.5 py-1.5 text-right text-sm"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingCell({ row: index, field: 'unit_price' })}
                      className="font-mono-num rounded-lg px-2 py-1 text-sm"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {formatCurrency(item.unit_price)}
                    </button>
                  )}
                </td>

                <td
                  className="font-mono-num px-4 py-3 text-right text-sm font-semibold"
                  style={{ color: 'var(--color-text)' }}
                >
                  {formatCurrency(item.quantity * item.unit_price)}
                </td>

                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    aria-label={`Remove ${item.item_name}`}
                    className="rounded-lg p-1.5 transition-opacity hover:opacity-75"
                    style={{ color: 'var(--color-danger-text)' }}
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot style={{ backgroundColor: 'var(--color-surface-subtle)' }}>
            <tr>
              <td
                colSpan={4}
                className="px-4 py-3 text-right text-sm font-semibold"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Items Subtotal
              </td>
              <td
                className="font-mono-num px-4 py-3 text-right text-base font-bold"
                style={{ color: 'var(--color-accent)' }}
              >
                {formatCurrency(calculateTotal())}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="space-y-3 p-4 lg:hidden">
        {items.map((item, index) => (
          <div
            key={index}
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="font-mono-num text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Item #{index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeItem(index)}
                aria-label={`Remove ${item.item_name}`}
                className="rounded-md p-1"
                style={{ color: 'var(--color-danger-text)' }}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Item Name
                </label>
                <input
                  type="text"
                  value={item.item_name}
                  onChange={(e) => handleCellChange(index, 'item_name', e.target.value)}
                  className="input-token w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.quantity}
                    onChange={(e) => handleCellChange(index, 'quantity', e.target.value)}
                    className="input-token font-mono-num w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                    Unit Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.unit_price}
                    onChange={(e) => handleCellChange(index, 'unit_price', e.target.value)}
                    className="input-token font-mono-num w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div
                className="flex items-center justify-between border-t pt-2"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Line Total
                </span>
                <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  {formatCurrency(item.quantity * item.unit_price)}
                </span>
              </div>
            </div>
          </div>
        ))}

        <div
          className="flex items-center justify-between rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-border-strong)',
          }}
        >
          <span className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
            Items Subtotal
          </span>
          <span className="font-mono-num text-base font-bold" style={{ color: 'var(--color-accent)' }}>
            {formatCurrency(calculateTotal())}
          </span>
        </div>
      </div>

      {/* Footer toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"
        style={{
          backgroundColor: 'var(--color-surface-subtle)',
          borderColor: 'var(--color-border)',
        }}
      >
        <button
          type="button"
          onClick={addNewItem}
          className="btn-pill-secondary px-4 py-2 text-xs font-semibold"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v12m6-6H6" />
          </svg>
          Add Item
        </button>
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Click any field on desktop to edit inline.
        </p>
      </div>
    </div>
  );
}
