'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';

import { Button, DataTable, Notice, PageHead, Panel } from '@/components/ui';
import { RecordForm } from '@/components/RecordForm';
import { useSession } from '@/app/session';
import { records } from '@/lib/services';
import type { RecordRow, RecordType } from '@/lib/types';
import { toast } from '@/components/toast';

/**
 * Generic register screen (client component).
 *
 * The register key is read from the URL via useParams(). This is the source of
 * truth on the client side — it stays in sync with client-side navigation and
 * never falls back to a prop that may be blank during a render transition.
 *
 * The list supports a generic status filter read straight from the type's
 * status field, so every register gets a status drop-down with no per-screen
 * code. Edit and delete are per-row, gated on the register's own permission.
 */
export default function RegisterBody() {
  const params = useParams<{ key: string }>();
  const key = params.key ?? '';

  const { loading: sessionLoading, can } = useSession();

  const [type, setType] = useState<RecordType | null>(null);
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<RecordRow | null>(null);
  // Register-specific actions: convert a Qualified lead into a deal, and
  // link a Won deal to its contract. Loose coupling — the generic engine is
  // untouched; only two buttons appear when the key matches.
  const [converting, setConverting] = useState<RecordRow | null>(null);
  const [linking, setLinking] = useState<RecordRow | null>(null);
  const [linkRef, setLinkRef] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const canCreate = type ? can(`${type.permissionModule}:create`) : false;
  const canEdit = type ? can(`${type.permissionModule}:update`) : false;
  const canDelete = type ? can(`${type.permissionModule}:delete`) : false;

  const isLead = key === 'leads';
  const isDeal = key === 'deals';
  const canDealCreate = isLead ? can('deal:create') : false;
  const canLeadUpdate = isLead ? can('lead:update') : false;

  async function convertLeadToDeal(lead: RecordRow): Promise<void> {
    if (!canDealCreate || !canLeadUpdate) {
      setError('You need deal:create and lead:update to convert a lead.');
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      // Prefill the deal from the lead's fields; the create form still
      // validates every value. The deal lands at the Qualified stage.
      const created = await records.create('deals', {
        data: {
          title: String(lead.data.company ?? lead.ref),
          client: String(lead.data.company ?? ''),
          service: String(lead.data.service ?? ''),
          value: lead.data.value ?? 0,
          owner: String(lead.data.owner ?? ''),
          stage: 'Qualified',
          probability: 50,
        },
      });
      await records.update('leads', lead.id, {
        data: { status: 'Converted', convertedDeal: created.ref },
      });
      toast(`Lead converted: deal ${created.ref} created.`);
      setConverting(null);
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed');
    } finally {
      setActionBusy(false);
    }
  }

  async function linkContract(deal: RecordRow): Promise<void> {
    setActionBusy(true);
    setError(null);
    try {
      await records.update('deals', deal.id, {
        data: { contractRef: linkRef.trim() },
      });
      toast(`Contract ${linkRef.trim()} linked to ${deal.ref}.`);
      setLinking(null);
      setLinkRef('');
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link the contract');
    } finally {
      setActionBusy(false);
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (sessionLoading) return;
      if (!key) return;
      const [typeRes, page] = await Promise.all([
        records.type(key),
        records.list(key, {
          search: search || undefined,
          limit: 200,
        }),
      ]);
      setType(typeRes);
      setRows(page.items);
      setTotal(page.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this register');
    } finally {
      setLoading(false);
    }
  }, [key, search, sessionLoading]);

  useEffect(() => {
    void load();
  }, [load]);

  // Reset the status filter on a key change, not on every load.
  useEffect(() => {
    setStatusFilter('');
  }, [key]);

  const statusOptions: string[] = type?.fields.find((f) => f.key === 'status')?.options ?? [];
  const hasStatusFilter = statusOptions.length > 0;

  const filteredRows = useMemo(() => {
    if (!statusFilter) return rows;
    return rows.filter((r) => String(r.data.status ?? '') === statusFilter);
  }, [rows, statusFilter]);

  function exportCsv(): void {
    if (!type) return;
    const fields = type.fields;
    const header = fields.map((f) => f.label).join(',');
    const lines = filteredRows.map((r) =>
      fields
        .map((f) => {
          const v = r.data[f.key];
          const s = v === undefined || v === null ? '' : String(typeof v === 'object' ? JSON.stringify(v) : v);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    );
    const blob = new Blob([`${header}\n${lines.join('\n')}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type.key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function deleteRow(row: RecordRow): Promise<void> {
    if (!window.confirm(`Delete ${row.ref}? This is a soft delete; the row is recoverable by an admin.`)) return;
    try {
      await records.remove(key, row.id);
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  const columns = useMemo(() => {
    if (!type) return [];
    return type.fields
      .filter((f) => f.listColumn)
      .slice(0, 7)
      .map((f) => ({ key: f.key, label: f.label, align: f.align as 'left' | 'right' }));
  }, [type]);

  const titleField = type?.titleField ?? '';

  if (sessionLoading) {
    return <Notice>Loading session…</Notice>;
  }

  if (error && !type) {
    return <Notice>{error}</Notice>;
  }

  function cellValue(value: unknown): string {
    if (value === undefined || value === null || value === '') return '—';
    if (typeof value === 'number') return value.toLocaleString();
    return String(value);
  }

  const showActions = canEdit || canDelete;

  return (
    <>
      <PageHead
        title={type?.label ?? key}
        description={type?.description}
        actions={
          <>
            <Button onClick={() => window.print()}>Print</Button>
            <Button onClick={() => exportCsv()}>Export CSV</Button>
            {canCreate ? (
              <Button variant="primary" onClick={() => setCreating(true)}>
                Add entry
              </Button>
            ) : null}
          </>
        }
      />

      <Panel
        title="Filter"
        bodyless
        sub={loading ? 'Loading' : `${filteredRows.length} of ${total} record${total === 1 ? '' : 's'}`}
      >
        <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference or any field…"
            className="rounded px-2.5 py-2 text-[13px] outline-none"
            style={{ background: 'var(--panel-2)', border: '1px solid var(--line)', color: 'var(--ink)' }}
          />
          {hasStatusFilter ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded px-2.5 py-2 text-[13px] outline-none"
              style={{ background: 'var(--panel-2)', border: '1px solid var(--line)', color: 'var(--ink)' }}
            >
              <option value="">All statuses</option>
              {statusOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          ) : null}
        </div>
      </Panel>

      <Panel title="Records" bodyless>
        <DataTable
          columns={
            [
              ...(columns.length > 0 ? columns : [{ key: titleField, label: type?.label ?? 'Record', align: 'left' as const }]),
              ...(showActions ? [{ key: '__action', label: '', align: 'right' as const }] : []),
            ]
          }
          rows={
            filteredRows.length === 0
              ? [
                  [
                    ...(columns.length > 0 ? columns : [{ key: titleField, label: '' }]).map(() => '—'),
                    ...(showActions ? [''] : []),
                  ],
                ]
              : filteredRows.map((r) =>
                  [
                    ...(columns.length > 0 ? columns : [{ key: titleField, label: '' }]).map((c) =>
                      c.key === '__action' ? '' : cellValue(r.data[c.key]),
                    ),
                    ...(showActions
                      ? [
                          <span key="a" className="flex items-center justify-end gap-2">
                            {canEdit ? (
                              <Button variant="small" onClick={() => setEditing(r)}>
                                Edit
                              </Button>
                            ) : null}
                            {isLead &&
                            r.data.status === 'Qualified' &&
                            canDealCreate &&
                            canLeadUpdate ? (
                              <Button variant="small" onClick={() => setConverting(r)}>
                                Convert to deal
                              </Button>
                            ) : null}
                            {isDeal &&
                            r.data.stage === 'Won' &&
                            String(r.data.contractRef ?? '') === '' &&
                            canEdit ? (
                              <Button variant="small" onClick={() => setLinking(r)}>
                                Link contract
                              </Button>
                            ) : null}
                            {canDelete ? (
                              <Button variant="small" onClick={() => void deleteRow(r)}>
                                Delete
                              </Button>
                            ) : null}
                          </span>,
                        ]
                      : []),
                  ],
                )
          }
        />
      </Panel>

      {editing && type ? (
        <RecordForm
          type={type}
          record={editing}
          onCancel={() => setEditing(null)}
          onSubmit={async (body) => {
            await records.update(key, editing.id, body);
            setEditing(null);
            void load();
          }}
        />
      ) : null}

      {converting && isLead ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: 'rgba(15,23,41,.45)' }}>
          <div className="w-full max-w-sm rounded p-4" style={{ background: 'var(--panel)', border: '1px solid var(--line)' }}>
            <h3 className="m-0 text-[14px] font-semibold">Convert {converting.ref} to a deal</h3>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--muted)' }}>
              Creates a Qualified deal pre-filled from the lead (company, service,
              value, owner) and marks the lead Converted. The new deal keeps its
              own reference; the lead row stores it in &ldquo;Converted to deal&rdquo;.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button onClick={() => setConverting(null)}>Cancel</Button>
              <Button variant="primary" disabled={actionBusy} onClick={() => void convertLeadToDeal(converting)}>
                {actionBusy ? 'Converting…' : 'Convert'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {linking && isDeal ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: 'rgba(15,23,41,.45)' }}>
          <form
            onSubmit={(e) => { e.preventDefault(); void linkContract(linking); }}
            className="w-full max-w-sm rounded p-4"
            style={{ background: 'var(--panel)', border: '1px solid var(--line)' }}
          >
            <h3 className="m-0 text-[14px] font-semibold">Link a contract to {linking.ref}</h3>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--muted)' }}>
              Type the contract reference (e.g. CT-2026-0001). The Contracts
              register lands in a later step; until then a plain reference keeps
              the deal and its signed scope linked.
            </p>
            <input
              value={linkRef}
              onChange={(e) => setLinkRef(e.target.value)}
              required
              placeholder="Contract reference"
              className="mt-3 w-full rounded px-2.5 py-1.5 text-[13px]"
              style={{ border: '1px solid var(--line)', background: '#fff' }}
            />
            <div className="mt-3 flex justify-end gap-2">
              <Button onClick={() => { setLinking(null); setLinkRef(''); }}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={actionBusy}>
                {actionBusy ? 'Linking…' : 'Link'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {creating && type ? (
        <RecordForm
          type={type}
          record={null}
          onCancel={() => setCreating(false)}
          onSubmit={async (body) => {
            await records.create(key, body);
            setCreating(false);
            void load();
          }}
        />
      ) : null}
    </>
  );
}
