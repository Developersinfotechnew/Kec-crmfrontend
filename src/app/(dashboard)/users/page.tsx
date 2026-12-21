'use client';

import { useCallback, useEffect, useState } from 'react';

import { admin } from '@/lib/services';
import type { RoleOption, UserOption } from '@/lib/services';
import { useSession } from '../../session';
import { Button, Chip, DataTable, Notice, PageHead, Panel } from '@/components/ui';

/**
 * People and the roles that gate them.
 *
 * An admin creates a person with a role and approves the login; the role
 * decides what the person may do. A per-user moduleAccess map narrows or
 * widens that further, module by module.
 *
 * Gated on `admin:view` here and again at the API. The client check only
 * decides what to render — a direct request fails either way.
 */

interface UserRow extends UserOption {}

/** Default password for a freshly created account. The user changes it. */
const DEFAULT_PASSWORD = 'Change-me-123';

const MODULE_KEYS = [
  'crm', 'client', 'lead', 'deal', 'tender', 'quotation',
  'campaign', 'note', 'calendar', 'contract', 'invoice',
  'payment', 'recurring', 'employee',
] as const;

export default function UsersPage() {
  const { can } = useSession();
  const [rows, setRows] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [rejecting, setRejecting] = useState<UserRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [accessEditing, setAccessEditing] = useState<UserRow | null>(null);
  const [accessDraft, setAccessDraft] = useState<Record<string, 'view' | 'add' | 'edit' | 'full'>>({});
  const [creatingUser, setCreatingUser] = useState(false);
  const canApprove = can('admin:approve');

  const pendingRows = rows.filter((r) => r.approvalStatus !== 'approved');
  const approvedRows = rows.filter((r) => r.approvalStatus === 'approved');

  async function doApprove(id: string): Promise<void> {
    try {
      await admin.approveUser(id);
      setRows((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, approvalStatus: 'approved', rejectionReason: '', isActive: true } : r,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve');
    }
  }

  async function doReject(): Promise<void> {
    if (!rejecting || !rejectReason.trim()) return;
    try {
      await admin.rejectUser(rejecting.id, rejectReason.trim());
      setRows((prev) =>
        prev.map((r) =>
          r.id === rejecting.id
            ? { ...r, approvalStatus: 'rejected', rejectionReason: rejectReason, isActive: false }
            : r,
        ),
      );
      setRejecting(null);
      setRejectReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject');
    }
  }

  function openAccessEditor(row: UserRow): void {
    setAccessEditing(row);
    setAccessDraft(row.moduleAccess ?? {});
  }

  async function saveAccessEditor(): Promise<void> {
    if (!accessEditing) return;
    try {
      await admin.setUserModuleAccess(accessEditing.id, accessDraft);
      setRows((prev) =>
        prev.map((r) => (r.id === accessEditing.id ? { ...r, moduleAccess: accessDraft } : r)),
      );
      setAccessEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save module access');
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [users, roleList] = await Promise.all([admin.users(), admin.roles()]);
      setRows(users);
      setRoles(roleList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const labelFor = (name: string) => roles.find((r) => r.name === name)?.label ?? name;

  return (
    <>
      <PageHead
        title="Users"
        description="People, their roles, and the module access that scopes each of them."
        actions={
          can('admin:create') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>Add user</Button>
          ) : null
        }
      />

      {error ? <Notice>{error}</Notice> : null}

      {pendingRows.length > 0 ? (
        <Panel title="Awaiting approval" bodyless>
          <DataTable
            columns={[
              { key: 'name', label: 'Name' },
              { key: 'email', label: 'Email' },
              { key: 'role', label: 'Role' },
              { key: 'action', label: '', align: 'right' },
            ]}
            rows={pendingRows.map((r) =>
              [
                r.name,
                r.email,
                labelFor(r.role),
                <span key="a" className="flex justify-end gap-2">
                  {canApprove ? (
                    <Button variant="small" onClick={() => void doApprove(r.id)}>Approve</Button>
                  ) : null}
                  <Button variant="small" onClick={() => { setRejecting(r); setRejectReason(''); }}>
                    Reject
                  </Button>
                </span>,
              ],
            )}
          />
        </Panel>
      ) : null}

      <Panel title="Active users" bodyless>
        <DataTable
          columns={[
            { key: 'name', label: 'Name' },
            { key: 'email', label: 'Email' },
            { key: 'role', label: 'Role' },
            { key: 'status', label: 'Status' },
            { key: 'action', label: '', align: 'right' },
          ]}
          rows={approvedRows.map((r) =>
            [
              r.name,
              r.email,
              labelFor(r.role),
              <Chip key="s" tone="ok">{r.isActive ? 'Active' : 'Inactive'}</Chip>,
              <span key="a" className="flex justify-end">
                <Button variant="small" onClick={() => openAccessEditor(r)}>Module access</Button>
              </span>,
            ],
          )}
        />
      </Panel>

      {rejecting ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: 'rgba(15,23,41,.45)' }}>
          <form
            onSubmit={(e) => { e.preventDefault(); void doReject(); }}
            className="w-full max-w-sm rounded p-4"
            style={{ background: 'var(--panel)', border: '1px solid var(--line)' }}
          >
            <h3 className="m-0 text-[14px] font-semibold">Reject {rejecting.name}</h3>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              required
              className="mt-3 w-full rounded px-2.5 py-1.5 text-[13px]"
              style={{ border: '1px solid var(--line)', background: '#fff' }}
              placeholder="Reason for rejection"
            />
            <div className="mt-3 flex justify-end gap-2">
              <Button onClick={() => setRejecting(null)}>Cancel</Button>
              <Button type="submit" variant="primary">Reject</Button>
            </div>
          </form>
        </div>
      ) : null}

      {accessEditing ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: 'rgba(15,23,41,.45)' }}>
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded p-4" style={{ background: 'var(--panel)', border: '1px solid var(--line)' }}>
            <h3 className="m-0 text-[14px] font-semibold">Module access — {accessEditing.name}</h3>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--muted)' }}>
              Additive grants on top of the role. Empty means the role alone decides.
            </p>
            <div className="mt-3 grid gap-2">
              {MODULE_KEYS.map((m) => (
                <label key={m} className="flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-[13px]"
                  style={{ border: '1px solid var(--line)', background: 'var(--panel-2)' }}>
                  <span style={{ color: 'var(--ink)' }}>{m}</span>
                  <select
                    value={accessDraft[m] ?? ''}
                    onChange={(e) => setAccessDraft((d) => {
                      const n = { ...d };
                      if (e.target.value) n[m] = e.target.value as 'view' | 'add' | 'edit' | 'full';
                      else delete n[m];
                      return n;
                    })}
                    className="rounded px-1.5 py-0.5 text-[12px]"
                    style={{ border: '1px solid var(--line)', background: '#fff' }}
                  >
                    <option value="">—</option>
                    <option value="view">view</option>
                    <option value="add">add</option>
                    <option value="edit">edit</option>
                    <option value="full">full</option>
                  </select>
                </label>
              ))}
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <Button onClick={() => setAccessEditing(null)}>Cancel</Button>
              <Button variant="primary" onClick={() => void saveAccessEditor()}>Save</Button>
            </div>
          </div>
        </div>
      ) : null}

      {creating ? (
        <UserCreateForm
          roles={roles}
          defaultPassword={DEFAULT_PASSWORD}
          onCancel={() => setCreating(false)}
          onCreated={async () => {
            setCreating(false);
            await load();
          }}
        />
      ) : null}
    </>
  );
}

function UserCreateForm({
  roles,
  defaultPassword,
  onCancel,
  onCreated,
}: {
  roles: RoleOption[];
  defaultPassword: string;
  onCancel: () => void;
  onCreated: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(roles[0]?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!role || !email.trim() || !name.trim()) {
      setError('Name, email and a role are required.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await admin.createUser({ name: name.trim(), email: email.trim(), password: defaultPassword, role });
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: 'rgba(15,23,41,.45)' }}>
      <form onSubmit={(e) => void submit(e)} className="w-full max-w-sm rounded p-4" style={{ background: 'var(--panel)', border: '1px solid var(--line)' }}>
        <h3 className="m-0 text-[14px] font-semibold">New user</h3>
        {error ? <p className="mt-2 text-[12px]" style={{ color: 'var(--red)' }}>{error}</p> : null}
        <div className="mt-3 grid gap-2.5">
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Full name"
            className="rounded px-2.5 py-1.5 text-[13px]" style={{ border: '1px solid var(--line)', background: '#fff' }} />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="Email"
            className="rounded px-2.5 py-1.5 text-[13px]" style={{ border: '1px solid var(--line)', background: '#fff' }} />
          <select value={role} onChange={(e) => setRole(e.target.value)}
            className="rounded px-2.5 py-1.5 text-[13px]" style={{ border: '1px solid var(--line)', background: '#fff' }}>
            <option value="" disabled>Choose a role…</option>
            {roles.map((r) => (
              <option key={r.name} value={r.name}>{r.label}</option>
            ))}
          </select>
          <p className="text-[11.5px]" style={{ color: 'var(--muted)' }}>
            Starting password <b>{defaultPassword}</b> — the user changes it at first login.
          </p>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Creating…' : 'Create'}</Button>
        </div>
      </form>
    </div>
  );
}
